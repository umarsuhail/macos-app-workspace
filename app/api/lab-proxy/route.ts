// Sends API Lab requests from the server, so browser CORS rules don't get in the way.
//
// This is a relay that can call any URL, so it only accepts callers who should have one:
//   - the custom header and the Sec-Fetch-Site check stop other websites from
//     driving it from a visitor's browser
// Only headers listed in the request are forwarded, never this site's own cookies.

const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;
const MAX_TIMEOUT_MS = 120_000;

type ProxyRequest = { url: string; method: string; headers: [string, string][]; follow: boolean; timeoutMs: number };

function frame(meta: object, body: Uint8Array = new Uint8Array(), status = 200) {
  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, metaBytes.length);
  return new Response(new Blob([length, metaBytes, body as BlobPart]), {
    status,
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": "attachment",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
      "x-lab-proxy": "1",
    },
  });
}

function parseProxyRequest(buffer: ArrayBuffer) {
  const metaLength = new DataView(buffer).getUint32(0);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, metaLength))) as ProxyRequest;
  return { meta, body: new Uint8Array(buffer, 4 + metaLength) };
}

async function readCapped(response: Response) {
  const chunks: Uint8Array[] = [];
  let size = 0, truncated = false;
  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_RESPONSE_BYTES) { truncated = true; await reader.cancel(); break; }
    chunks.push(value);
  }
  return { bytes: new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer()), truncated };
}

export async function POST(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (request.headers.get("x-lab-proxy") !== "1" || (fetchSite && fetchSite !== "same-origin")) {
    return frame({ error: { code: "forbidden", message: "This relay only accepts requests from API Lab." } }, undefined, 403);
  }

  let parsed: ReturnType<typeof parseProxyRequest>;
  try {
    parsed = parseProxyRequest(await request.arrayBuffer());
    const { protocol } = new URL(parsed.meta.url);
    if (protocol !== "http:" && protocol !== "https:") throw new Error("Only http and https URLs can be requested.");
  } catch (error) {
    return frame({ error: { code: "invalid", message: error instanceof Error ? error.message : "Invalid request." } });
  }

  const { meta, body } = parsed;
  const started = Date.now();
  try {
    const headers = new Headers(meta.headers);
    if (!headers.has("user-agent")) headers.set("user-agent", "API-Lab/1.0");
    const upstream = await fetch(meta.url, {
      method: meta.method,
      headers,
      body: body.length && meta.method !== "GET" && meta.method !== "HEAD" ? (body as BodyInit) : undefined,
      redirect: meta.follow ? "follow" : "manual",
      signal: AbortSignal.timeout(Math.min(Math.max(meta.timeoutMs, 1), MAX_TIMEOUT_MS)),
    });
    const ttfb = Date.now() - started;
    const { bytes, truncated } = await readCapped(upstream);
    const responseHeaders = [...upstream.headers.entries()].filter(([name]) => name !== "set-cookie");
    for (const cookie of upstream.headers.getSetCookie()) responseHeaders.push(["set-cookie", cookie]);
    return frame({
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
      url: upstream.url || meta.url,
      redirected: upstream.redirected,
      ttfb,
      total: Date.now() - started,
      truncated,
    }, bytes);
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    // Node reports "fetch failed" and puts the useful part (ECONNREFUSED, ENOTFOUND, …) in the cause.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
    const message = error instanceof Error ? error.message : String(error);
    return frame({ error: { code: timedOut ? "timeout" : "network", message: cause && message === "fetch failed" ? cause : message } });
  }
}
