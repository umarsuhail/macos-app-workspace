import { emptyAuth, jsonError, kv, normalizeCollections, normalizeEnvs, normalizeRequest, paramsFromUrl, uid, urlFromParams, type Collection, type Env, type RequestData, type Saved } from "./model";
import type { Prepared } from "./send";

/* cURL import */

function tokenize(command: string) {
  const tokens: string[] = [];
  let current = "", started = false, quote: string | null = null;
  for (let i = 0; i < command.length; i++) {
    const char = command[i];
    if (quote) {
      if (char === quote) quote = null;
      else if (char === "\\" && quote === '"' && /["\\$`]/.test(command[i + 1] ?? "")) current += command[++i];
      else current += char;
    } else if (char === "'" || char === '"') { quote = char; started = true; }
    else if (char === "\\") {
      if (command[i + 1] === "\n" || command[i + 1] === "\r") { i += command[i + 1] === "\r" ? 2 : 1; continue; }
      current += command[++i] ?? ""; started = true;
    } else if (/\s/.test(char)) { if (started) { tokens.push(current); current = ""; started = false; } }
    else { current += char; started = true; }
  }
  if (started) tokens.push(current);
  return tokens;
}

// Chrome's "Copy as cURL (cmd)" escapes everything with ^ for the Windows command prompt.
const fromWindowsCmd = (command: string) => (/\^"|\^\s*\r?\n/.test(command)
  ? command.replace(/\^\s*\r?\n/g, " ").replace(/\^\\\^"/g, '\\"').replace(/\^(.)/g, "$1")
  : command);

const VALUE_FLAGS: Record<string, string> = {
  "-X": "method", "--request": "method", "-H": "header", "--header": "header", "-d": "data", "--data": "data", "--data-raw": "data", "--data-binary": "data", "--data-ascii": "data",
  "--data-urlencode": "urlencode", "--json": "json", "-F": "form", "--form": "form", "--form-string": "form", "-u": "user", "--user": "user", "-A": "agent", "--user-agent": "agent",
  "-b": "cookie", "--cookie": "cookie", "-e": "referer", "--referer": "referer", "--url": "url", "-m": "timeout", "--max-time": "timeout",
  "-o": "ignore", "--output": "ignore", "--connect-timeout": "ignore", "-w": "ignore", "--write-out": "ignore", "-c": "ignore", "--cookie-jar": "ignore", "--retry": "ignore", "-x": "ignore", "--proxy": "ignore", "--cacert": "ignore", "--cert": "ignore", "--key": "ignore",
};

export const looksLikeCurl = (value: string) => /^\s*curl(\.exe)?\s/i.test(value);

export function parseCurl(command: string): RequestData {
  const tokens = tokenize(fromWindowsCmd(command.trim())).slice(1);
  let method = "", url = "", useQuery = false, timeoutMs = 0;
  const headers: { key: string; value: string }[] = [];
  const data: string[] = [], urlencoded: string[] = [], formRows: string[] = [];
  let user = "";

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token.startsWith("-")) { if (!url) url = token; continue; }
    let flag = token, value: string | undefined;
    const equals = token.startsWith("--") ? token.indexOf("=") : -1;
    if (equals > 0) { flag = token.slice(0, equals); value = token.slice(equals + 1); }
    else if (!token.startsWith("--") && token.length > 2 && VALUE_FLAGS[token.slice(0, 2)]) { flag = token.slice(0, 2); value = token.slice(2); }

    const kind = VALUE_FLAGS[flag];
    if (!kind) {
      if (flag === "-G" || flag === "--get") useQuery = true;
      if (flag === "-I" || flag === "--head") method = "HEAD";
      continue;
    }
    value ??= tokens[++i] ?? "";
    switch (kind) {
      case "method": method = value.toUpperCase(); break;
      case "url": url = value; break;
      case "header": {
        const at = value.indexOf(":");
        if (at > 0) headers.push({ key: value.slice(0, at).trim(), value: value.slice(at + 1).trim() });
        break;
      }
      case "data": data.push(value); break;
      case "urlencode": urlencoded.push(value); break;
      case "json":
        data.push(value);
        if (!headers.some(header => header.key.toLowerCase() === "content-type")) headers.push({ key: "Content-Type", value: "application/json" });
        break;
      case "form": formRows.push(value); break;
      case "user": user = value; break;
      case "agent": headers.push({ key: "User-Agent", value }); break;
      case "cookie": headers.push({ key: "Cookie", value }); break;
      case "referer": headers.push({ key: "Referer", value }); break;
      case "timeout": timeoutMs = Number(value) * 1000; break;
    }
  }

  const request = normalizeRequest({ method: method || (data.length || urlencoded.length || formRows.length ? (useQuery ? "GET" : "POST") : "GET"), url });
  if (timeoutMs > 0) request.timeoutMs = timeoutMs;

  const typeOf = () => headers.find(header => header.key.toLowerCase() === "content-type")?.value.toLowerCase() ?? "";
  const body = data.join("&");
  if (useQuery && (body || urlencoded.length)) {
    const extra = [body, ...urlencoded.map(pair => encodeURI(pair))].filter(Boolean).join("&");
    request.url = `${request.url}${request.url.includes("?") ? "&" : "?"}${extra}`;
  } else if (formRows.length) {
    request.bodyMode = "multipart";
    request.form = formRows.map(row => {
      const at = row.indexOf("=");
      const value = at < 0 ? "" : row.slice(at + 1);
      const entry = kv(at < 0 ? row : row.slice(0, at), value.startsWith("@") ? value.slice(1).split(";")[0] : value);
      if (value.startsWith("@")) entry.isFile = true;
      return entry;
    });
  } else if (urlencoded.length || /x-www-form-urlencoded/.test(typeOf()) || (body && !typeOf() && /^[^\s{["=]+=/.test(body))) {
    request.bodyMode = "form";
    const pairs = [...body.split("&"), ...urlencoded].filter(Boolean);
    request.form = pairs.map(pair => {
      const at = pair.indexOf("=");
      const decode = (part: string) => { try { return decodeURIComponent(part.replace(/\+/g, " ")); } catch { return part; } };
      return at < 0 ? kv(decode(pair)) : kv(decode(pair.slice(0, at)), decode(pair.slice(at + 1)));
    });
  } else if (body) {
    request.bodyMode = /json/.test(typeOf()) || !jsonError(body) ? "json" : "text";
    request.bodyText = body;
  }

  const kept = headers.filter(header => {
    const name = header.key.toLowerCase();
    if (name === "content-type") {
      if (request.bodyMode === "json" && /^application\/json/i.test(header.value)) return false;
      if (request.bodyMode === "form" || request.bodyMode === "multipart") return false;
    }
    if (name === "authorization" && /^bearer\s+/i.test(header.value)) {
      request.auth = { ...emptyAuth(), type: "bearer", token: header.value.replace(/^bearer\s+/i, "") };
      return false;
    }
    return true;
  });
  request.headers = kept.map(header => kv(header.key, header.value));
  if (user) {
    const at = user.indexOf(":");
    request.auth = { ...emptyAuth(), type: "basic", username: at < 0 ? user : user.slice(0, at), password: at < 0 ? "" : user.slice(at + 1) };
  }
  request.params = paramsFromUrl(request.url, []);
  return request;
}

/* Code generation */

const shellQuote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;
const written = (prepared: Prepared) => prepared.headers.filter(header => header.source !== "default");

export function toCurl(prepared: Prepared) {
  const parts = [`curl -X ${prepared.method} ${shellQuote(prepared.url)}`];
  for (const header of written(prepared)) parts.push(`-H ${shellQuote(`${header.key}: ${header.value}`)}`);
  if (prepared.body.kind === "text") parts.push(`--data-raw ${shellQuote(prepared.body.text)}`);
  if (prepared.body.kind === "multipart") for (const row of prepared.body.rows) parts.push(`-F ${shellQuote(`${row.key}=${row.isFile ? "@" : ""}${row.value}`)}`);
  return parts.join(" \\\n  ");
}

export function toFetch(prepared: Prepared) {
  const lines = [`const response = await fetch(${JSON.stringify(prepared.url)}, {`, `  method: ${JSON.stringify(prepared.method)},`];
  const headers = written(prepared);
  if (headers.length) {
    lines.push("  headers: {");
    for (const header of headers) lines.push(`    ${JSON.stringify(header.key)}: ${JSON.stringify(header.value)},`);
    lines.push("  },");
  }
  let before = "";
  if (prepared.body.kind === "text") lines.push(`  body: ${JSON.stringify(prepared.body.text)},`);
  if (prepared.body.kind === "multipart") {
    before = `const form = new FormData();\n${prepared.body.rows.map(row => (row.isFile ? `form.append(${JSON.stringify(row.key)}, fileInput.files[0]); // ${row.value}` : `form.append(${JSON.stringify(row.key)}, ${JSON.stringify(row.value)});`)).join("\n")}\n\n`;
    lines.push("  body: form,");
  }
  lines.push("});", "const data = await response.text();", "console.log(response.status, data);");
  return before + lines.join("\n");
}

const pythonString = (value: string) => JSON.stringify(value);

export function toPython(prepared: Prepared) {
  const lines = ["import requests", ""];
  const args = [pythonString(prepared.url)];
  const headers = written(prepared);
  if (headers.length) {
    lines.push("headers = {", ...headers.map(header => `    ${pythonString(header.key)}: ${pythonString(header.value)},`), "}", "");
    args.push("headers=headers");
  }
  if (prepared.body.kind === "text") { lines.push(`data = ${pythonString(prepared.body.text)}`, ""); args.push("data=data"); }
  if (prepared.body.kind === "multipart") {
    const files = prepared.body.rows.filter(row => row.isFile), fields = prepared.body.rows.filter(row => !row.isFile);
    if (fields.length) { lines.push("data = {", ...fields.map(row => `    ${pythonString(row.key)}: ${pythonString(row.value)},`), "}", ""); args.push("data=data"); }
    if (files.length) { lines.push("files = {", ...files.map(row => `    ${pythonString(row.key)}: open(${pythonString(row.value || "file")}, "rb"),`), "}", ""); args.push("files=files"); }
  }
  lines.push(`response = requests.request(${pythonString(prepared.method)}, ${args.join(", ")})`, "print(response.status_code, response.text)");
  return lines.join("\n");
}

/* Import and export */

export type Imported = { collections: Collection[]; envs: Env[]; summary: string };

type PostmanValue = { key?: unknown; value?: unknown; disabled?: unknown; type?: unknown; src?: unknown };

function fromPostmanAuth(auth: unknown) {
  const source = (auth ?? {}) as Record<string, unknown>;
  const read = (name: string) => {
    const entries = source[String(source.type)];
    return Array.isArray(entries) ? String((entries as PostmanValue[]).find(entry => entry.key === name)?.value ?? "") : "";
  };
  if (source.type === "bearer") return { ...emptyAuth(), type: "bearer" as const, token: read("token") };
  if (source.type === "basic") return { ...emptyAuth(), type: "basic" as const, username: read("username"), password: read("password") };
  if (source.type === "apikey") return { ...emptyAuth(), type: "apikey" as const, key: read("key"), value: read("value"), placement: read("in") === "query" ? ("query" as const) : ("header" as const) };
  return emptyAuth();
}

function fromPostmanRequest(name: string, input: unknown, inheritedAuth: unknown): Saved {
  const request = (typeof input === "string" ? { url: input, method: "GET" } : input ?? {}) as Record<string, unknown>;
  const rawUrl = request.url && typeof request.url === "object" ? String((request.url as { raw?: unknown }).raw ?? "") : String(request.url ?? "");
  const rows = (value: unknown) => (Array.isArray(value) ? (value as PostmanValue[]) : []);
  const result = normalizeRequest({ name, method: request.method, url: rawUrl, auth: fromPostmanAuth(request.auth ?? inheritedAuth) });
  result.headers = rows(request.header).map(row => kv(String(row.key ?? ""), String(row.value ?? ""), !row.disabled));
  result.params = paramsFromUrl(rawUrl, []);

  const body = (request.body ?? {}) as Record<string, unknown>;
  if (body.mode === "raw" && body.raw) {
    const language = String(((body.options as { raw?: { language?: unknown } })?.raw?.language) ?? "");
    result.bodyText = String(body.raw);
    result.bodyMode = language === "json" || !jsonError(result.bodyText) ? "json" : "text";
  } else if (body.mode === "urlencoded") {
    result.bodyMode = "form";
    result.form = rows(body.urlencoded).map(row => kv(String(row.key ?? ""), String(row.value ?? ""), !row.disabled));
  } else if (body.mode === "formdata") {
    result.bodyMode = "multipart";
    result.form = rows(body.formdata).map(row => {
      const entry = kv(String(row.key ?? ""), String((row.type === "file" ? row.src : row.value) ?? ""), !row.disabled);
      if (row.type === "file") entry.isFile = true;
      return entry;
    });
  } else if (body.mode === "graphql") {
    const graphql = (body.graphql ?? {}) as { query?: unknown; variables?: unknown };
    let variables: unknown = {};
    try { variables = JSON.parse(String(graphql.variables || "{}")); } catch { /* Left empty if unreadable. */ }
    result.bodyMode = "json";
    result.bodyText = JSON.stringify({ query: String(graphql.query ?? ""), variables }, null, 2);
  }
  result.url = rawUrl || urlFromParams("", result.params);
  return { ...result, id: uid() };
}

function fromPostmanItems(items: unknown, prefix: string, auth: unknown): Saved[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((entry: Record<string, unknown>) => {
    const name = String(entry?.name ?? "Untitled");
    if (Array.isArray(entry?.item)) return fromPostmanItems(entry.item, `${prefix}${name} / `, entry.auth ?? auth);
    return entry?.request ? [fromPostmanRequest(`${prefix}${name}`, entry.request, auth)] : [];
  });
}

const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? "" : "s"}`;

export function parseImport(source: string): Imported {
  const data = JSON.parse(source) as Record<string, unknown>;
  if (!data || typeof data !== "object") throw new Error("That file doesn't contain anything API Lab can import.");

  if (data.apiLab) {
    const fresh = <T extends { id: string }>(item: T): T => ({ ...item, id: uid() });
    const collections = normalizeCollections(data.collections).map(collection => ({ ...fresh(collection), requests: collection.requests.map(fresh) }));
    const envs = normalizeEnvs(data.envs).map(fresh);
    return { collections, envs, summary: `${count(collections.length, "collection")} and ${count(envs.length, "environment")}` };
  }

  const info = data.info as { name?: unknown; schema?: unknown } | undefined;
  if (info && Array.isArray(data.item)) {
    const requests = fromPostmanItems(data.item, "", data.auth);
    const name = String(info.name ?? "Imported");
    const variables = (Array.isArray(data.variable) ? data.variable : []) as PostmanValue[];
    const envs: Env[] = variables.length ? [{ id: uid(), name, vars: variables.map(row => kv(String(row.key ?? ""), String(row.value ?? ""))) }] : [];
    return { collections: [{ id: uid(), name, open: true, requests }], envs, summary: `"${name}" with ${count(requests.length, "request")}` };
  }

  if (Array.isArray(data.values) && typeof data.name === "string") {
    const vars = (data.values as (PostmanValue & { enabled?: unknown })[]).map(row => kv(String(row.key ?? ""), String(row.value ?? ""), row.enabled !== false));
    return { collections: [], envs: [{ id: uid(), name: data.name, vars }], summary: `environment "${data.name}"` };
  }

  throw new Error("That file isn't an API Lab export, a Postman collection or a Postman environment.");
}

export const toExport = (collections: Collection[], envs: Env[]) => JSON.stringify({ apiLab: 1, collections, envs }, null, 2);
