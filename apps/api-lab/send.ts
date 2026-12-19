import { emptyAuth, kv, normalizeRequest, parseLooseJson, resolve, type Auth, type LabResponse, type RequestData } from "./model";

export type PreparedHeader = { key: string; value: string; source: "yours" | "auth" | "body" | "default" };
export type PreparedBody =
  | { kind: "none" }
  | { kind: "text"; text: string }
  | { kind: "multipart"; rows: { key: string; value: string; rowId: string; isFile: boolean }[] };
export type Prepared = { method: string; url: string; headers: PreparedHeader[]; body: PreparedBody; missing: string[]; urlError: string; bodyError: string };

export type Failure = { title: string; detail: string; hint?: string };
export type Outcome = { ok: true; response: LabResponse } | { ok: false; cancelled?: boolean; failure: Failure };

// Files can't live in localStorage, so picked files are held here for the session.
export const pickedFiles = new Map<string, File>();

const LOCAL_HOST = /^(localhost|127\.|0\.0\.0\.0|\[::1\]|::1)/i;
const utf8ToBase64 = (value: string) => btoa(String.fromCharCode(...new TextEncoder().encode(value)));

// oauthToken is the access token fetched for an OAuth 2.0 request, when there is one yet.
export function prepare(request: RequestData, vars: Record<string, string>, oauthToken?: string): Prepared {
  const missing = new Set<string>();
  const fill = (value: string) => resolve(value, vars, missing);

  const urlMissing = new Set<string>();
  let url = resolve(request.url.trim(), vars, urlMissing);
  urlMissing.forEach(name => missing.add(name));
  let urlError = "", bodyError = "";

  const headers: PreparedHeader[] = request.headers.filter(row => row.enabled && row.key.trim()).map(row => ({ key: fill(row.key.trim()), value: fill(row.value), source: "yours" }));
  const has = (name: string) => headers.some(header => header.key.toLowerCase() === name);

  const { auth } = request;
  let queryAuth: [string, string] | null = null;
  if (auth.type === "bearer" && auth.token && !has("authorization")) headers.push({ key: "Authorization", value: `Bearer ${fill(auth.token)}`, source: "auth" });
  if (auth.type === "basic" && auth.username && !has("authorization")) headers.push({ key: "Authorization", value: `Basic ${utf8ToBase64(`${fill(auth.username)}:${fill(auth.password)}`)}`, source: "auth" });
  if (auth.type === "apikey" && auth.key) {
    if (auth.placement === "query") queryAuth = [fill(auth.key), fill(auth.value)];
    else if (!has(fill(auth.key).toLowerCase())) headers.push({ key: fill(auth.key), value: fill(auth.value), source: "auth" });
  }
  if (auth.type === "oauth2" && !has("authorization")) headers.push({ key: "Authorization", value: `Bearer ${oauthToken ?? "<access token>"}`, source: "auth" });

  let body: PreparedBody = { kind: "none" };
  if (request.method !== "GET" && request.method !== "HEAD") {
    const addType = (type: string) => { if (!has("content-type")) headers.push({ key: "Content-Type", value: type, source: "body" }); };
    if (request.bodyMode === "json" && request.bodyText.trim()) { body = { kind: "text", text: fill(request.bodyText) }; addType("application/json"); }
    else if (request.bodyMode === "graphql" && request.bodyText.trim()) {
      let variables: unknown = {};
      if (request.graphqlVars.trim()) {
        try { variables = parseLooseJson(fill(request.graphqlVars)); }
        catch (error) { bodyError = `The GraphQL variables aren't valid JSON: ${error instanceof Error ? error.message : "check them in Body"}`; }
      }
      body = { kind: "text", text: JSON.stringify({ query: fill(request.bodyText), variables }) };
      addType("application/json");
    }
    else if (request.bodyMode === "text" && request.bodyText) { body = { kind: "text", text: fill(request.bodyText) }; addType("text/plain"); }
    else if (request.bodyMode === "form") {
      const pairs = new URLSearchParams();
      for (const row of request.form) if (row.enabled && row.key) pairs.append(fill(row.key), fill(row.value));
      if ([...pairs].length) { body = { kind: "text", text: pairs.toString() }; addType("application/x-www-form-urlencoded"); }
    } else if (request.bodyMode === "multipart") {
      const rows = request.form.filter(row => row.enabled && row.key).map(row => ({ key: fill(row.key), value: row.isFile ? row.value : fill(row.value), rowId: row.id, isFile: !!row.isFile }));
      if (rows.length) body = { kind: "multipart", rows };
    }
  }
  if (!has("accept")) headers.push({ key: "Accept", value: "*/*", source: "default" });
  if (!has("user-agent")) headers.push({ key: "User-Agent", value: "API-Lab/1.0", source: "default" });

  if (!url) urlError = "Enter a URL to send this request.";
  else if (urlMissing.size) urlError = `The URL uses ${[...urlMissing].map(name => `{{${name}}}`).join(", ")}, which has no value yet.`;
  else {
    if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) url = `${LOCAL_HOST.test(url) ? "http" : "https"}://${url}`;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") urlError = "Only http and https URLs can be requested.";
      else {
        if (queryAuth) parsed.searchParams.append(queryAuth[0], queryAuth[1]);
        url = parsed.href;
      }
    } catch { urlError = `"${url}" isn't a valid URL.`; }
  }

  return { method: request.method, url, headers, body, missing: [...missing], urlError, bodyError };
}

async function bodyBytes(body: PreparedBody): Promise<{ bytes: Uint8Array | null; contentType?: string }> {
  if (body.kind === "text") return { bytes: new TextEncoder().encode(body.text) };
  if (body.kind === "multipart") {
    const data = new FormData();
    for (const row of body.rows) {
      const file = row.isFile ? pickedFiles.get(row.rowId) : undefined;
      if (row.isFile && !file) throw new Error(`Choose a file again for "${row.key}". Files aren't kept after a reload.`);
      data.append(row.key, file ?? row.value);
    }
    const encoded = new Response(data);
    return { bytes: new Uint8Array(await encoded.arrayBuffer()), contentType: encoded.headers.get("content-type") ?? undefined };
  }
  return { bytes: null };
}

function isTextual(contentType: string, bytes: Uint8Array) {
  if (/json|xml|text\/|javascript|urlencoded|yaml|csv|graphql/i.test(contentType)) return true;
  if (contentType) return false;
  return !bytes.subarray(0, 1024).includes(0);
}

function buildResponse(fields: Omit<LabResponse, "text" | "json" | "isJson" | "contentType">): LabResponse {
  const contentType = fields.headers.find(([key]) => key.toLowerCase() === "content-type")?.[1] ?? "";
  let responseText: string | null = null, json: unknown = undefined, isJson = false;
  if (isTextual(contentType, fields.bytes)) {
    const charset = /charset=([^;\s]+)/i.exec(contentType)?.[1] ?? "utf-8";
    try { responseText = new TextDecoder(charset).decode(fields.bytes); } catch { responseText = new TextDecoder().decode(fields.bytes); }
    // Parse by content, since plenty of APIs send JSON as text/plain or with no type at all.
    if (responseText.length && responseText.length < 20_000_000 && /^\s*[[{"\d\-tfn]/.test(responseText) && (/json/i.test(contentType) || /^\s*[[{]/.test(responseText))) {
      try { json = JSON.parse(responseText); isJson = true; } catch { /* Shown as raw text. */ }
    }
  }
  return { ...fields, text: responseText, json, isJson, contentType };
}

type ServerResult = { kind: "response"; response: LabResponse } | { kind: "failure"; failure: Failure } | { kind: "unavailable" };

async function viaServer(prepared: Prepared, bytes: Uint8Array | null, headers: [string, string][], follow: boolean, timeoutMs: number, signal: AbortSignal): Promise<ServerResult> {
  const meta = new TextEncoder().encode(JSON.stringify({ url: prepared.url, method: prepared.method, headers, follow, timeoutMs }));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, meta.length);
  const reply = await fetch("/api/lab-proxy", { method: "POST", headers: { "x-lab-proxy": "1", "content-type": "application/octet-stream" }, body: new Blob([length, meta, (bytes ?? new Uint8Array()) as BlobPart]), signal });
  if (reply.headers.get("x-lab-proxy") !== "1") return { kind: "unavailable" };

  const buffer = await reply.arrayBuffer();
  const metaLength = new DataView(buffer).getUint32(0);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, metaLength)));
  if (info.error) {
    if (info.error.code === "timeout") return { kind: "failure", failure: { title: "The request timed out", detail: `No response within ${Math.round(timeoutMs / 1000)} seconds.`, hint: "Is the server slow or unreachable? You can raise the limit in Settings." } };
    return { kind: "failure", failure: { title: "Couldn't reach the server", detail: info.error.message, hint: "Check the address and that the server is running. It may be a wrong host or port, a DNS failure or a refused connection." } };
  }
  return { kind: "response", response: buildResponse({ status: info.status, statusText: info.statusText, headers: info.headers, bytes: new Uint8Array(buffer, 4 + metaLength), ttfb: info.ttfb, total: info.total, via: "server", finalUrl: info.url, redirected: info.redirected, truncated: info.truncated }) };
}

async function viaBrowser(prepared: Prepared, bytes: Uint8Array | null, headers: [string, string][], follow: boolean, timeoutMs: number, signal: AbortSignal): Promise<LabResponse> {
  const started = performance.now();
  const reply = await fetch(prepared.url, {
    method: prepared.method,
    headers: headers.filter(([key]) => key.toLowerCase() !== "user-agent"),
    body: bytes ? (bytes as BodyInit) : undefined,
    redirect: follow ? "follow" : "manual",
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
    credentials: "omit",
  });
  const ttfb = performance.now() - started;
  const received = new Uint8Array(await reply.arrayBuffer());
  return buildResponse({ status: reply.status, statusText: reply.statusText, headers: [...reply.headers.entries()], bytes: received, ttfb, total: performance.now() - started, via: "browser", finalUrl: reply.url || prepared.url, redirected: reply.redirected, truncated: false });
}

// The workspace server runs on this machine, so it reaches the same addresses the
// browser can, without CORS getting in the way. "auto" uses it and falls back to the
// browser only if the relay doesn't answer.
const startsOnServer = (request: RequestData) => request.route !== "browser";

export async function execute(request: RequestData, prepared: Prepared, signal: AbortSignal): Promise<Outcome> {
  const browserFailure = (): Failure => ({
    title: "The browser couldn't complete this request",
    detail: "Either the server is unreachable, or it doesn't allow calls from this page (CORS).",
    hint: "Set Settings → Send through to Server to avoid CORS.",
  });
  try {
    const { bytes, contentType } = await bodyBytes(prepared.body);
    const headers = prepared.headers.map((header): [string, string] => [header.key, header.value]);
    if (contentType && !headers.some(([key]) => key.toLowerCase() === "content-type")) headers.push(["Content-Type", contentType]);

    if (startsOnServer(request)) {
      const result = await viaServer(prepared, bytes, headers, request.followRedirects, request.timeoutMs, signal);
      if (result.kind === "response") return { ok: true, response: result.response };
      if (result.kind === "failure") return { ok: false, failure: result.failure };
      if (request.route === "server") {
        return { ok: false, failure: { title: "The server route isn't available", detail: "The relay didn't respond.", hint: "Set Send through to Browser in Settings." } };
      }
    }
    try {
      return { ok: true, response: await viaBrowser(prepared, bytes, headers, request.followRedirects, request.timeoutMs, signal) };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      if (error instanceof DOMException && error.name === "TimeoutError") return { ok: false, failure: { title: "The request timed out", detail: `No response within ${Math.round(request.timeoutMs / 1000)} seconds.`, hint: "You can raise the limit in Settings." } };
      return { ok: false, failure: browserFailure() };
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return { ok: false, cancelled: true, failure: { title: "Cancelled", detail: "You cancelled this request." } };
    return { ok: false, failure: { title: "Couldn't send the request", detail: error instanceof Error ? error.message : String(error) } };
  }
}

/* OAuth 2.0 client credentials */

export type OAuthToken = { token: string; expiresAt: number | null };

// The token request, built as an ordinary request so it goes through the same route,
// timeout and error handling as everything else.
export function oauthTokenRequest(auth: Auth, vars: Record<string, string>): RequestData {
  const fill = (value: string) => resolve(value, vars);
  const request = normalizeRequest({ name: "OAuth token", method: "POST", url: fill(auth.tokenUrl), bodyMode: "form" });
  request.form = [kv("grant_type", "client_credentials")];
  if (auth.clientAuth === "basic") request.auth = { ...emptyAuth(), type: "basic", username: fill(auth.clientId), password: fill(auth.clientSecret) };
  else request.form.push(kv("client_id", fill(auth.clientId)), kv("client_secret", fill(auth.clientSecret)));
  if (auth.scope.trim()) request.form.push(kv("scope", fill(auth.scope)));
  request.headers = [kv("Accept", "application/json")];
  return request;
}

export function readOAuthToken(response: LabResponse, now: number): ({ ok: true } & OAuthToken) | { ok: false; message: string } {
  const body = (response.isJson && response.json && typeof response.json === "object" ? response.json : {}) as Record<string, unknown>;
  if (response.status < 400 && typeof body.access_token === "string" && body.access_token) {
    const seconds = Number(body.expires_in);
    return { ok: true, token: body.access_token, expiresAt: Number.isFinite(seconds) && seconds > 0 ? now + seconds * 1000 : null };
  }
  const reason = [body.error, body.error_description].filter(part => typeof part === "string" && part).join(": ");
  if (reason) return { ok: false, message: `The token server said ${reason}.` };
  if (response.status >= 400) return { ok: false, message: `The token server answered ${response.status}${response.statusText ? ` ${response.statusText}` : ""}.` };
  return { ok: false, message: "The token server's answer has no access_token." };
}

// Tokens are kept per token URL, client and scope, with variables filled in.
export const oauthCacheKey = (auth: Auth, vars: Record<string, string>) => JSON.stringify([auth.tokenUrl, auth.clientId, auth.clientSecret, auth.scope, auth.clientAuth].map(value => resolve(value, vars)));
