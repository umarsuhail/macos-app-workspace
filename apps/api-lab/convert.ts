import { emptyAuth, jsonError, kv, normalizeCollections, normalizeEnvs, normalizeRequest, paramsFromUrl, uid, urlFromParams, type Collection, type Env, type KV, type RequestData, type Saved } from "./model";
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

export function toHttpie(prepared: Prepared) {
  const parts = [`http ${prepared.method} ${shellQuote(prepared.url)}`];
  for (const header of written(prepared)) parts.push(shellQuote(`${header.key}:${header.value}`));
  if (prepared.body.kind === "text") parts.push(`--raw ${shellQuote(prepared.body.text)}`);
  if (prepared.body.kind === "multipart") {
    parts.push("--multipart");
    for (const row of prepared.body.rows) parts.push(shellQuote(`${row.key}${row.isFile ? "@" : "="}${row.value}`));
  }
  return parts.join(" \\\n  ");
}

const goString = (value: string) => JSON.stringify(value);

export function toGo(prepared: Prepared) {
  const imports = new Set(["fmt", "io", "net/http"]);
  const setup: string[] = [];
  let body = "nil";
  if (prepared.body.kind === "text") { imports.add("strings"); body = `strings.NewReader(${goString(prepared.body.text)})`; }
  if (prepared.body.kind === "multipart") {
    imports.add("bytes").add("mime/multipart");
    setup.push("\tvar payload bytes.Buffer", "\twriter := multipart.NewWriter(&payload)");
    for (const row of prepared.body.rows) {
      if (row.isFile) {
        imports.add("os").add("path/filepath");
        setup.push("\t{", `\t\tfile, err := os.Open(${goString(row.value || "file")})`, "\t\tif err != nil {\n\t\t\tpanic(err)\n\t\t}", `\t\tpart, _ := writer.CreateFormFile(${goString(row.key)}, filepath.Base(file.Name()))`, "\t\tio.Copy(part, file)", "\t\tfile.Close()", "\t}");
      } else setup.push(`\twriter.WriteField(${goString(row.key)}, ${goString(row.value)})`);
    }
    setup.push("\twriter.Close()", "");
    body = "&payload";
  }
  const lines = [
    "package main", "", "import (", ...[...imports].sort().map(name => `\t"${name}"`), ")", "", "func main() {",
    ...setup,
    `\treq, err := http.NewRequest(${goString(prepared.method)}, ${goString(prepared.url)}, ${body})`,
    "\tif err != nil {", "\t\tpanic(err)", "\t}",
    ...written(prepared).map(header => `\treq.Header.Set(${goString(header.key)}, ${goString(header.value)})`),
    ...(prepared.body.kind === "multipart" ? ["\treq.Header.Set(\"Content-Type\", writer.FormDataContentType())"] : []),
    "", "\tresp, err := http.DefaultClient.Do(req)", "\tif err != nil {", "\t\tpanic(err)", "\t}", "\tdefer resp.Body.Close()",
    "\tdata, _ := io.ReadAll(resp.Body)", "\tfmt.Println(resp.Status, string(data))", "}",
  ];
  return lines.join("\n");
}

const psString = (value: string) => `'${value.replace(/'/g, "''")}'`;

export function toPowerShell(prepared: Prepared) {
  // Windows PowerShell refuses Content-Type in -Headers, so it goes in -ContentType.
  const headers = written(prepared).filter(header => header.key.toLowerCase() !== "content-type");
  const contentType = written(prepared).find(header => header.key.toLowerCase() === "content-type")?.value;
  const method = prepared.method[0] + prepared.method.slice(1).toLowerCase();
  const lines: string[] = [];
  const args = [`-Uri ${psString(prepared.url)}`, `-Method ${method}`];
  if (headers.length) {
    lines.push("$headers = @{", ...headers.map(header => `  ${psString(header.key)} = ${psString(header.value)}`), "}", "");
    args.push("-Headers $headers");
  }
  if (contentType && prepared.body.kind === "text") args.push(`-ContentType ${psString(contentType)}`);
  if (prepared.body.kind === "text") args.push(`-Body ${psString(prepared.body.text)}`);
  if (prepared.body.kind === "multipart") {
    lines.push("# -Form needs PowerShell 7 or later.", "$form = @{", ...prepared.body.rows.map(row => `  ${psString(row.key)} = ${row.isFile ? `Get-Item ${psString(row.value || "file")}` : psString(row.value)}`), "}", "");
    args.push("-Form $form");
  }
  lines.push(`$response = Invoke-RestMethod ${args.join(" ")}`, "$response");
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
  if (source.type === "oauth2" && read("grant_type") === "client_credentials") return { ...emptyAuth(), type: "oauth2" as const, tokenUrl: read("accessTokenUrl"), clientId: read("clientId"), clientSecret: read("clientSecret"), scope: read("scope"), clientAuth: read("client_authentication") === "body" ? ("body" as const) : ("basic" as const) };
  if (source.type === "oauth2") return { ...emptyAuth(), type: "bearer" as const, token: read("accessToken") || "{{token}}" };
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
    result.bodyMode = "graphql";
    result.bodyText = String(graphql.query ?? "");
    const variables = typeof graphql.variables === "string" ? graphql.variables : graphql.variables ? JSON.stringify(graphql.variables) : "";
    try { result.graphqlVars = variables.trim() ? JSON.stringify(JSON.parse(variables), null, 2) : ""; } catch { result.graphqlVars = variables; }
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

  if (typeof data.openapi === "string" || data.swagger === "2.0") return fromOpenApi(data);
  const log = data.log as { entries?: unknown } | undefined;
  if (log && Array.isArray(log.entries)) return fromHar(log.entries);

  throw new Error("That file isn't an API Lab export, a Postman collection or environment, an OpenAPI or Swagger file (as JSON), or a HAR file.");
}

/* OpenAPI 3 and Swagger 2 */

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

// Follows a local "#/a/b" reference, at most a few levels deep.
function deref(root: Json, value: unknown, seen = 0): Json {
  const node = object(value);
  if (typeof node.$ref !== "string" || seen > 8) return node;
  if (!node.$ref.startsWith("#/")) return {};
  let target: unknown = root;
  for (const part of node.$ref.slice(2).split("/")) target = object(target)[part.replace(/~1/g, "/").replace(/~0/g, "~")];
  return deref(root, target, seen + 1);
}

// An example value built from a schema, preferring the examples the file gives.
function sample(root: Json, input: unknown, depth = 0): unknown {
  const schema = deref(root, input);
  if (depth > 6) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  if (Array.isArray(schema.allOf)) return Object.assign({}, ...schema.allOf.map(part => object(sample(root, part, depth + 1))));
  const choice = array(schema.oneOf)[0] ?? array(schema.anyOf)[0];
  if (choice) return sample(root, choice, depth + 1);
  const type = Array.isArray(schema.type) ? schema.type.find(item => item !== "null") : schema.type;
  if (type === "object" || schema.properties) return Object.fromEntries(Object.entries(object(schema.properties)).map(([key, value]) => [key, sample(root, value, depth + 1)]));
  if (type === "array") return [sample(root, schema.items, depth + 1)];
  if (type === "integer" || type === "number") return 0;
  if (type === "boolean") return false;
  if (type === "string") return schema.format === "date-time" ? "2026-01-01T00:00:00Z" : schema.format === "date" ? "2026-01-01" : schema.format === "uuid" ? "00000000-0000-0000-0000-000000000000" : schema.format === "email" ? "name@example.com" : "string";
  return null;
}

const asText = (value: unknown) => (value === undefined || value === null ? "" : typeof value === "string" ? value : JSON.stringify(value));

function parameterValue(root: Json, parameter: Json) {
  const examples = Object.values(object(parameter.examples)).map(example => object(example).value);
  const schema = deref(root, parameter.schema);
  const value = parameter.example ?? examples[0] ?? parameter["x-example"] ?? schema.example ?? schema.default ?? parameter.default ?? array(schema.enum)[0];
  return asText(value);
}

function authFromScheme(root: Json, scheme: Json): RequestData["auth"] {
  const type = String(scheme.type ?? "").toLowerCase();
  if (type === "http" && String(scheme.scheme).toLowerCase() === "basic" || type === "basic") return { ...emptyAuth(), type: "basic", username: "{{username}}", password: "{{password}}" };
  if (type === "http") return { ...emptyAuth(), type: "bearer", token: "{{token}}" };
  if (type === "apikey") return { ...emptyAuth(), type: "apikey", key: String(scheme.name ?? "X-API-Key"), value: "{{apiKey}}", placement: scheme.in === "query" ? "query" : "header" };
  if (type === "oauth2") {
    const flow = object(object(scheme.flows).clientCredentials);
    const tokenUrl = String(flow.tokenUrl ?? (scheme.flow === "application" ? scheme.tokenUrl ?? "" : ""));
    if (tokenUrl) return { ...emptyAuth(), type: "oauth2", tokenUrl, clientId: "{{clientId}}", clientSecret: "{{clientSecret}}", scope: Object.keys(object(flow.scopes ?? scheme.scopes)).join(" ") };
  }
  if (type === "oauth2" || type === "openidconnect") return { ...emptyAuth(), type: "bearer", token: "{{token}}" };
  return emptyAuth();
}

function baseUrlOf(data: Json) {
  if (data.swagger) {
    const host = String(data.host ?? "");
    return host ? `${String(array(data.schemes)[0] ?? "https")}://${host}${String(data.basePath ?? "")}` : String(data.basePath ?? "");
  }
  const server = object(array(data.servers)[0]);
  const variables = object(server.variables);
  return String(server.url ?? "").replace(/\{([^}]+)\}/g, (whole, name: string) => asText(object(variables[name]).default) || whole);
}

function fromOpenApi(data: Json): Imported {
  const name = String(object(data.info).title ?? "Imported API");
  const schemes = object(object(data.components).securitySchemes ?? data.securityDefinitions);
  const requests: Saved[] = [];
  for (const [path, item] of Object.entries(object(data.paths))) {
    const pathItem = deref(data, item);
    for (const method of HTTP_METHODS) {
      if (!pathItem[method]) continue;
      const operation = object(pathItem[method]);
      const parameters = new Map<string, Json>();
      for (const parameter of [...array(pathItem.parameters), ...array(operation.parameters)].map(entry => deref(data, entry))) parameters.set(`${parameter.in}:${parameter.name}`, parameter);

      const tag = array(operation.tags)[0];
      const request = normalizeRequest({ method, name: `${tag ? `${String(tag)} / ` : ""}${String(operation.summary || operation.operationId || `${method.toUpperCase()} ${path}`)}` });
      const query: KV[] = [], form: KV[] = [];
      for (const parameter of parameters.values()) {
        const key = String(parameter.name ?? ""), value = parameterValue(data, parameter), required = parameter.required === true;
        if (parameter.in === "query") query.push(kv(key, value, required));
        if (parameter.in === "header" && !/^(accept|content-type|authorization)$/i.test(key)) request.headers.push(kv(key, value, required || !!value));
        if (parameter.in === "body") { request.bodyMode = "json"; request.bodyText = JSON.stringify(sample(data, parameter.schema), null, 2); }
        if (parameter.in === "formData") {
          const row = kv(key, parameter.type === "file" ? "" : value, true);
          if (parameter.type === "file") { row.isFile = true; request.bodyMode = "multipart"; }
          form.push(row);
        }
      }
      if (form.length) { request.bodyMode = request.bodyMode === "multipart" || array(operation.consumes ?? data.consumes).includes("multipart/form-data") ? "multipart" : "form"; request.form = form; }

      const content = object(deref(data, operation.requestBody).content);
      const jsonType = Object.keys(content).find(type => /json/i.test(type));
      const formType = Object.keys(content).find(type => /x-www-form-urlencoded|multipart\/form-data/i.test(type));
      if (jsonType) {
        const media = object(content[jsonType]);
        const example = media.example ?? object(Object.values(object(media.examples))[0]).value;
        request.bodyMode = "json";
        request.bodyText = JSON.stringify(example !== undefined ? example : sample(data, media.schema), null, 2);
      } else if (formType) {
        const properties = object(deref(data, object(content[formType]).schema).properties);
        request.bodyMode = /multipart/i.test(formType) ? "multipart" : "form";
        request.form = Object.entries(properties).map(([key, value]) => {
          const property = deref(data, value);
          const row = kv(key, property.format === "binary" ? "" : asText(sample(data, property)));
          if (property.format === "binary") row.isFile = true;
          return row;
        });
      }

      const security = array(operation.security ?? data.security);
      const schemeName = Object.keys(object(security[0]))[0];
      if (schemeName && schemes[schemeName]) request.auth = authFromScheme(data, deref(data, schemes[schemeName]));

      request.params = query;
      request.url = urlFromParams(`{{baseUrl}}${path.replace(/\{([^}]+)\}/g, "{{$1}}")}`, query);
      requests.push({ ...request, id: uid() });
    }
  }
  const envs: Env[] = [{ id: uid(), name, vars: [kv("baseUrl", baseUrlOf(data))] }];
  return { collections: [{ id: uid(), name, open: true, requests }], envs, summary: `"${name}" with ${count(requests.length, "request")} and its server as {{baseUrl}}` };
}

/* HAR, as saved from the browser's developer tools */

const STATIC_FILE = /\.(js|mjs|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|map|mp4|webm|mp3)$/i;
const KEPT_TYPES = new Set(["xhr", "fetch", "document", "other"]);
const BROWSER_HEADERS = /^(:|sec-)|^(content-length|host|connection|accept-encoding|user-agent|upgrade-insecure-requests|priority)$/i;

function fromHar(entries: unknown[]): Imported {
  const requests: Saved[] = [];
  const seen = new Set<string>();
  for (const entry of entries.map(object)) {
    const source = object(entry.request);
    const url = String(source.url ?? ""), method = String(source.method ?? "GET").toUpperCase();
    let pathname = url;
    try { pathname = new URL(url).pathname; } catch { continue; }
    const type = typeof entry._resourceType === "string" ? entry._resourceType : "";
    if (method === "OPTIONS" || (type ? !KEPT_TYPES.has(type) : STATIC_FILE.test(pathname))) continue;

    const post = object(source.postData);
    const signature = JSON.stringify([method, url, post.text ?? ""]);
    if (seen.has(signature)) continue;
    seen.add(signature);

    const request = normalizeRequest({ name: `${pathname}`, method, url });
    const mime = String(post.mimeType ?? "").toLowerCase();
    const posted = array(post.params).map(object);
    if (/multipart\/form-data/.test(mime) && posted.length) {
      request.bodyMode = "multipart";
      request.form = posted.map(param => {
        const row = kv(String(param.name ?? ""), String(param.fileName ?? param.value ?? ""));
        if (param.fileName) row.isFile = true;
        return row;
      });
    } else if (/x-www-form-urlencoded/.test(mime)) {
      request.bodyMode = "form";
      request.form = posted.length ? posted.map(param => kv(String(param.name ?? ""), String(param.value ?? ""))) : [...new URLSearchParams(String(post.text ?? ""))].map(([key, value]) => kv(key, value));
    } else if (typeof post.text === "string" && post.text) {
      request.bodyText = post.text;
      request.bodyMode = /json/.test(mime) || !jsonError(post.text) ? "json" : "text";
    }
    request.headers = array(source.headers).map(object)
      .filter(header => !BROWSER_HEADERS.test(String(header.name ?? "")))
      .filter(header => !(String(header.name).toLowerCase() === "content-type" && request.bodyMode !== "text"))
      .map(header => kv(String(header.name ?? ""), String(header.value ?? "")));
    request.params = paramsFromUrl(url, []);
    requests.push({ ...request, id: uid() });
  }
  if (!requests.length) throw new Error("That HAR file has no API requests in it, only page files such as scripts and images.");
  let name = "Browser capture";
  try { name = new URL(requests[0].url).host; } catch { /* Keeps the default name. */ }
  return { collections: [{ id: uid(), name, open: true, requests }], envs: [], summary: `"${name}" with ${count(requests.length, "request")} from the browser` };
}

export const toExport = (collections: Collection[], envs: Env[]) => JSON.stringify({ apiLab: 1, collections, envs }, null, 2);
