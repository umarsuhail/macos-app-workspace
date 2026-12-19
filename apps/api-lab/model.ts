export const uid = () => Math.random().toString(36).slice(2, 10);

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

export type KV = { id: string; key: string; value: string; enabled: boolean; isFile?: boolean };
export type AuthType = "none" | "bearer" | "basic" | "apikey" | "oauth2";
export type Auth = {
  type: AuthType; token: string; username: string; password: string; key: string; value: string; placement: "header" | "query";
  // OAuth 2.0 client credentials. clientAuth says where the client ID and secret go on the token request.
  tokenUrl: string; clientId: string; clientSecret: string; scope: string; clientAuth: "body" | "basic";
};
export type BodyMode = "none" | "json" | "text" | "form" | "multipart" | "graphql";
export type CheckKind = "status" | "time" | "contains" | "json" | "header";
export type Check = { id: string; kind: CheckKind; target: string; value: string; enabled: boolean };
export type Capture = { id: string; name: string; path: string };
export type Route = "auto" | "server" | "browser";
export type Panel = "params" | "headers" | "auth" | "body" | "checks" | "settings";

export type RequestData = {
  name: string;
  method: string;
  url: string;
  params: KV[];
  headers: KV[];
  auth: Auth;
  bodyMode: BodyMode;
  bodyText: string;
  // Variables for a GraphQL query, as JSON. The query itself is bodyText.
  graphqlVars: string;
  form: KV[];
  checks: Check[];
  captures: Capture[];
  followRedirects: boolean;
  timeoutMs: number;
  route: Route;
};
export type Saved = RequestData & { id: string };
export type Tab = RequestData & { id: string; savedId?: string; panel: Panel };
export type Collection = { id: string; name: string; open: boolean; requests: Saved[] };
export type Env = { id: string; name: string; vars: KV[] };
export type HistoryEntry = { id: string; at: number; status: number | null; ms: number | null; request: RequestData };
export type Store = {
  tabs: Tab[];
  activeTab: string;
  collections: Collection[];
  history: HistoryEntry[];
  envs: Env[];
  activeEnv: string | null;
  layout: "stacked" | "side";
  sidebar: boolean;
  split: number;
};

const STORE_KEY = "api-lab-v1";
export const HISTORY_LIMIT = 50;
const HISTORY_BODY_LIMIT = 50_000;

export const kv = (key = "", value = "", enabled = true): KV => ({ id: uid(), key, value, enabled });
export const emptyAuth = (): Auth => ({ type: "none", token: "", username: "", password: "", key: "", value: "", placement: "header", tokenUrl: "", clientId: "", clientSecret: "", scope: "", clientAuth: "body" });

// Everything read from storage or an imported file goes through these, so a damaged
// or hand-edited value can't break the app later.
const text = (value: unknown, fallback = "") => (typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : fallback);
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(item => item && typeof item === "object") : []);
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => (options.includes(value as T) ? (value as T) : fallback);

function normalizeKVs(value: unknown): KV[] {
  return list(value).map(row => ({ id: text(row.id) || uid(), key: text(row.key), value: text(row.value), enabled: row.enabled !== false, ...(row.isFile === true ? { isFile: true } : {}) }));
}

export function normalizeRequest(input: unknown): RequestData {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const auth = (source.auth && typeof source.auth === "object" ? source.auth : {}) as Record<string, unknown>;
  return {
    name: text(source.name),
    method: text(source.method, "GET").toUpperCase() || "GET",
    url: text(source.url),
    params: normalizeKVs(source.params),
    headers: normalizeKVs(source.headers),
    auth: {
      type: oneOf(auth.type, ["none", "bearer", "basic", "apikey", "oauth2"] as const, "none"),
      token: text(auth.token),
      username: text(auth.username),
      password: text(auth.password),
      key: text(auth.key),
      value: text(auth.value),
      placement: oneOf(auth.placement, ["header", "query"] as const, "header"),
      tokenUrl: text(auth.tokenUrl),
      clientId: text(auth.clientId),
      clientSecret: text(auth.clientSecret),
      scope: text(auth.scope),
      clientAuth: oneOf(auth.clientAuth, ["body", "basic"] as const, "body"),
    },
    bodyMode: oneOf(source.bodyMode, ["none", "json", "text", "form", "multipart", "graphql"] as const, "none"),
    bodyText: text(source.bodyText),
    graphqlVars: text(source.graphqlVars),
    form: normalizeKVs(source.form),
    checks: list(source.checks).map(check => ({ id: text(check.id) || uid(), kind: oneOf(check.kind, ["status", "time", "contains", "json", "header"] as const, "status"), target: text(check.target), value: text(check.value), enabled: check.enabled !== false })),
    captures: list(source.captures).map(capture => ({ id: text(capture.id) || uid(), name: text(capture.name), path: text(capture.path) })),
    followRedirects: source.followRedirects !== false,
    timeoutMs: typeof source.timeoutMs === "number" && source.timeoutMs > 0 ? source.timeoutMs : 30_000,
    route: oneOf(source.route, ["auto", "server", "browser"] as const, "auto"),
  };
}

// Only the fields that describe the request, in a fixed order, so two can be compared as JSON.
export const requestData = (source: RequestData): RequestData => normalizeRequest(source);
export const sameRequest = (a: RequestData, b: RequestData) => JSON.stringify(requestData(a)) === JSON.stringify(requestData(b));

export const newTab = (data?: Partial<RequestData>, savedId?: string): Tab => {
  const request = normalizeRequest(data);
  return { ...request, id: uid(), savedId, panel: request.bodyMode !== "none" ? "body" : "params" };
};
export const isBlank = (tab: Tab) => !tab.savedId && sameRequest(tab, { ...normalizeRequest({}), followRedirects: tab.followRedirects, timeoutMs: tab.timeoutMs, route: tab.route });

export function normalizeCollections(value: unknown): Collection[] {
  return list(value).map(collection => ({
    id: text(collection.id) || uid(),
    name: text(collection.name, "Collection"),
    open: collection.open !== false,
    requests: list(collection.requests).map(request => ({ ...normalizeRequest(request), id: text(request.id) || uid() })),
  }));
}
export function normalizeEnvs(value: unknown): Env[] {
  return list(value).map(env => ({ id: text(env.id) || uid(), name: text(env.name, "Environment"), vars: normalizeKVs(env.vars) }));
}

function defaultStore(): Store {
  const tab = newTab();
  const env: Env = { id: uid(), name: "Local", vars: [] };
  return { tabs: [tab], activeTab: tab.id, collections: [], history: [], envs: [env], activeEnv: env.id, layout: "stacked", sidebar: true, split: .46 };
}

export function loadStore(): Store {
  const fallback = defaultStore();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Record<string, unknown> | null;
    if (!saved || typeof saved !== "object") return fallback;
    const tabs: Tab[] = list(saved.tabs).map(tab => ({ ...normalizeRequest(tab), id: text(tab.id) || uid(), savedId: text(tab.savedId) || undefined, panel: oneOf(tab.panel, ["params", "headers", "auth", "body", "checks", "settings"] as const, "params") }));
    if (!tabs.length) tabs.push(newTab());
    const envs = normalizeEnvs(saved.envs);
    return {
      tabs,
      activeTab: tabs.some(tab => tab.id === saved.activeTab) ? text(saved.activeTab) : tabs[0].id,
      collections: normalizeCollections(saved.collections),
      history: list(saved.history).slice(0, HISTORY_LIMIT).map(entry => ({ id: text(entry.id) || uid(), at: typeof entry.at === "number" ? entry.at : Date.now(), status: typeof entry.status === "number" ? entry.status : null, ms: typeof entry.ms === "number" ? entry.ms : null, request: normalizeRequest(entry.request) })),
      envs,
      activeEnv: envs.some(env => env.id === saved.activeEnv) ? text(saved.activeEnv) : envs[0]?.id ?? null,
      layout: oneOf(saved.layout, ["stacked", "side"] as const, "stacked"),
      sidebar: saved.sidebar !== false,
      split: typeof saved.split === "number" ? Math.min(.8, Math.max(.2, saved.split)) : .46,
    };
  } catch { return fallback; }
}

export function saveStore(store: Store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); return true; } catch { return false; }
}

export function historyEntry(request: RequestData, status: number | null, ms: number | null): HistoryEntry {
  const copy = requestData(request);
  if (copy.bodyText.length > HISTORY_BODY_LIMIT) copy.bodyText = "";
  return { id: uid(), at: Date.now(), status, ms, request: copy };
}

/* Query string <-> params table. The URL is kept as typed so {{variables}} survive. */

function splitUrl(url: string) {
  const hashAt = url.indexOf("#");
  const hash = hashAt < 0 ? "" : url.slice(hashAt);
  const beforeHash = hashAt < 0 ? url : url.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  return { base: queryAt < 0 ? beforeHash : beforeHash.slice(0, queryAt), query: queryAt < 0 ? "" : beforeHash.slice(queryAt + 1), hash };
}

export function paramsFromUrl(url: string, current: KV[]): KV[] {
  const enabled = current.filter(row => row.enabled);
  const parsed = splitUrl(url).query.split("&").filter(Boolean).map((pair, index) => {
    const at = pair.indexOf("=");
    return { id: enabled[index]?.id ?? uid(), key: at < 0 ? pair : pair.slice(0, at), value: at < 0 ? "" : pair.slice(at + 1), enabled: true };
  });
  return [...parsed, ...current.filter(row => !row.enabled)];
}

export function urlFromParams(url: string, params: KV[]) {
  const { base, hash } = splitUrl(url);
  const escape = (value: string) => value.replace(/&/g, "%26").replace(/#/g, "%23");
  const query = params.filter(row => row.enabled && row.key).map(row => (row.value ? `${escape(row.key)}=${escape(row.value)}` : escape(row.key))).join("&");
  return `${base}${query ? `?${query}` : ""}${hash}`;
}

/* Variables */

const VARIABLE = /\{\{\s*([\w.$-]+)\s*\}\}/g;
const BUILT_INS: Record<string, () => string> = {
  $timestamp: () => String(Math.floor(Date.now() / 1000)),
  $isoDate: () => new Date().toISOString(),
  $uuid: () => globalThis.crypto?.randomUUID?.() ?? `${uid()}${uid()}`,
  $randomInt: () => String(Math.floor(Math.random() * 1000)),
};
export const BUILT_IN_NAMES = Object.keys(BUILT_INS);

export const varsOf = (env?: Env | null): Record<string, string> => Object.fromEntries((env?.vars ?? []).filter(row => row.enabled && row.key).map(row => [row.key, row.value]));

export function resolve(value: string, vars: Record<string, string>, missing?: Set<string>) {
  return value.replace(VARIABLE, (whole, name: string) => {
    if (Object.hasOwn(vars, name)) return vars[name];
    if (Object.hasOwn(BUILT_INS, name)) return BUILT_INS[name]();
    missing?.add(name);
    return whole;
  });
}

/* JSON helpers */

// {{var}} outside a string isn't valid JSON, but it's what people write for numbers and booleans.
function maskVariables(source: string) {
  const masked: string[] = [];
  let output = "", inString = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (inString) {
      output += char;
      if (char === "\\") output += source[++i] ?? "";
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
      output += char;
    } else if (char === "{" && source[i + 1] === "{") {
      const end = source.indexOf("}}", i);
      if (end < 0) { output += char; continue; }
      masked.push(source.slice(i, end + 2));
      output += `"__lab_var_${masked.length - 1}__"`;
      i = end + 1;
    } else output += char;
  }
  return { output, masked };
}

export function parseLooseJson(source: string): unknown {
  const { output, masked } = maskVariables(source);
  if (masked.length) throw new Error(`${masked[0]} has no value yet.`);
  return JSON.parse(output);
}

export function jsonError(source: string) {
  if (!source.trim()) return "";
  try { JSON.parse(maskVariables(source).output); return ""; }
  catch (error) { return error instanceof Error ? error.message : "Invalid JSON"; }
}

export function formatJson(source: string) {
  const { output, masked } = maskVariables(source);
  return JSON.stringify(JSON.parse(output), null, 2).replace(/"__lab_var_(\d+)__"/g, (_, index: string) => masked[Number(index)]);
}

// Dotted paths such as data.items[0].id or $.items[*].id. Returns every match.
export function readPath(root: unknown, path: string): unknown[] {
  const tokens = path.trim().replace(/^\$\.?/, "").match(/[^.[\]"']+|\[\*\]|\[\d+\]|\["[^"]*"\]|\['[^']*'\]/g) ?? [];
  let current: unknown[] = [root];
  for (const token of tokens) {
    const next: unknown[] = [];
    const key = token.startsWith('["') || token.startsWith("['") ? token.slice(2, -2) : token.startsWith("[") && token !== "[*]" ? token.slice(1, -1) : token;
    for (const item of current) {
      if (item === null || typeof item !== "object") continue;
      if (key === "[*]" || key === "*") next.push(...Object.values(item));
      else if (Object.hasOwn(item, key)) next.push((item as Record<string, unknown>)[key]);
    }
    current = next;
  }
  return current;
}

export const childPath = (parent: string, key: string, isArray: boolean) => {
  if (isArray) return `${parent}[${key}]`;
  if (/^[A-Za-z_$][\w$-]*$/.test(key)) return parent ? `${parent}.${key}` : key;
  return `${parent}["${key}"]`;
};

/* Responses */

export type LabResponse = {
  status: number;
  statusText: string;
  headers: [string, string][];
  bytes: Uint8Array;
  text: string | null;
  json: unknown;
  isJson: boolean;
  contentType: string;
  ttfb: number | null;
  total: number;
  via: "server" | "browser";
  finalUrl: string;
  redirected: boolean;
  truncated: boolean;
};

export const headerValue = (response: LabResponse, name: string) => response.headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const formatMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`);

const STATUS_HINTS: Record<number, { hint: string; panel?: Panel }> = {
  400: { hint: "The server rejected the request as malformed. Check the body and parameters.", panel: "body" },
  401: { hint: "You aren't authenticated. Check the credentials in Auth.", panel: "auth" },
  403: { hint: "You're authenticated but not allowed to do this, or the server is refusing this client.", panel: "auth" },
  404: { hint: "Nothing exists at this URL. Check the path and any IDs in it." },
  405: { hint: "This URL doesn't accept this method. Try a different one." },
  406: { hint: "The server can't produce the format asked for in the Accept header.", panel: "headers" },
  408: { hint: "The server gave up waiting for the request." },
  409: { hint: "The request conflicts with the current state, such as a duplicate record." },
  410: { hint: "This resource has been permanently removed." },
  413: { hint: "The body is larger than the server accepts.", panel: "body" },
  415: { hint: "The server doesn't accept this body format. Check Content-Type.", panel: "headers" },
  422: { hint: "The format is fine, but the values failed validation. The response usually says which.", panel: "body" },
  429: { hint: "You've hit a rate limit. Wait before retrying, and look for a Retry-After header." },
  500: { hint: "The server crashed handling this. The problem is on its side, so check its logs." },
  501: { hint: "The server doesn't support this method at all." },
  502: { hint: "A gateway got a bad reply from the server behind it. That service may be down." },
  503: { hint: "The server is overloaded or down for maintenance. Try again shortly." },
  504: { hint: "A gateway timed out waiting for the server behind it." },
};
export const statusHint = (status: number) => STATUS_HINTS[status];

/* Checks */

export type CheckResult = { id: string; pass: boolean; label: string; actual: string };

const shortValue = (value: unknown) => {
  const shown = typeof value === "string" ? value : JSON.stringify(value) ?? "undefined";
  return shown.length > 120 ? `${shown.slice(0, 120)}…` : shown;
};

function matchesStatus(status: number, expected: string) {
  return expected.split(/[,\s]+/).filter(Boolean).some(part => /^\dxx$/i.test(part) ? String(status)[0] === part[0] : Number(part) === status);
}

function matchesValue(actual: unknown, expected: string) {
  if (typeof actual === "string") return actual === expected;
  try { return JSON.stringify(actual) === JSON.stringify(JSON.parse(expected)); } catch { return String(actual) === expected; }
}

export function evaluateChecks(checks: Check[], response: LabResponse, vars: Record<string, string>): CheckResult[] {
  return checks.filter(check => check.enabled).map(check => {
    const value = resolve(check.value, vars), target = resolve(check.target, vars);
    switch (check.kind) {
      case "status":
        return { id: check.id, label: `Status is ${value || "2xx"}`, pass: matchesStatus(response.status, value || "2xx"), actual: String(response.status) };
      case "time":
        return { id: check.id, label: `Responds in under ${value} ms`, pass: response.total < Number(value), actual: formatMs(response.total) };
      case "contains":
        return { id: check.id, label: `Body contains "${value}"`, pass: (response.text ?? "").includes(value), actual: response.text === null ? "binary body" : (response.text.includes(value) ? "found" : "not found") };
      case "header": {
        const actual = headerValue(response, target);
        return { id: check.id, label: value ? `Header ${target} contains "${value}"` : `Header ${target} exists`, pass: actual !== undefined && actual.includes(value), actual: actual ?? "missing" };
      }
      case "json": {
        const found = response.isJson ? readPath(response.json, target) : [];
        const label = value ? `${target} equals ${value}` : `${target} exists`;
        if (!found.length) return { id: check.id, label, pass: false, actual: response.isJson ? "path not found" : "body isn't JSON" };
        return { id: check.id, label, pass: !value || found.some(item => matchesValue(item, value)), actual: shortValue(found.length === 1 ? found[0] : found) };
      }
    }
  });
}

// Pulls captured values out of a response. Returns the variables that were found.
export function runCaptures(captures: Capture[], response: LabResponse): Record<string, string> {
  const captured: Record<string, string> = {};
  if (!response.isJson) return captured;
  for (const { name, path } of captures) {
    const found = name && path ? readPath(response.json, path) : [];
    if (found.length) captured[name] = typeof found[0] === "string" ? found[0] : JSON.stringify(found[0]);
  }
  return captured;
}

export function applyCaptures(env: Env, captured: Record<string, string>): Env {
  const vars = env.vars.map(row => (Object.hasOwn(captured, row.key) ? { ...row, value: captured[row.key], enabled: true } : row));
  for (const [name, value] of Object.entries(captured)) if (!vars.some(row => row.key === name)) vars.push(kv(name, value));
  return { ...env, vars };
}

/* Comparing two responses */

export type DiffLine = { kind: "same" | "add" | "remove"; text: string };
const DIFF_LIMIT = 4_000_000; // Cells in the comparison table, about 2000 by 2000 changed lines.

// Line diff by longest common subsequence, after trimming the lines both share at
// the start and end. Returns null when the changed part is too large to compare quickly.
export function diffLines(before: string, after: string): DiffLine[] | null {
  const a = before.split("\n"), b = after.split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const midA = a.slice(start, endA), midB = b.slice(start, endB);
  if (midA.length * midB.length > DIFF_LIMIT) return null;

  const rows = midA.length + 1, cols = midB.length + 1;
  const table = new Uint32Array(rows * cols);
  for (let i = midA.length - 1; i >= 0; i--) {
    for (let j = midB.length - 1; j >= 0; j--) {
      table[i * cols + j] = midA[i] === midB[j] ? table[(i + 1) * cols + j + 1] + 1 : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const middle: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < midA.length && j < midB.length) {
    if (midA[i] === midB[j]) { middle.push({ kind: "same", text: midA[i] }); i++; j++; }
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) middle.push({ kind: "remove", text: midA[i++] });
    else middle.push({ kind: "add", text: midB[j++] });
  }
  while (i < midA.length) middle.push({ kind: "remove", text: midA[i++] });
  while (j < midB.length) middle.push({ kind: "add", text: midB[j++] });
  const same = (text: string): DiffLine => ({ kind: "same", text });
  return [...a.slice(0, start).map(same), ...middle, ...a.slice(endA).map(same)];
}

export type DiffChunk = { kind: "lines"; lines: DiffLine[] } | { kind: "skipped"; count: number };

// Keeps changed lines with a few lines of context around them, and folds the long
// unchanged stretches in between.
export function foldDiff(lines: DiffLine[], context = 3): DiffChunk[] {
  const keep = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind === "same") return;
    for (let at = Math.max(0, index - context); at <= Math.min(lines.length - 1, index + context); at++) keep[at] = true;
  });
  const chunks: DiffChunk[] = [];
  lines.forEach((line, index) => {
    const last = chunks.at(-1);
    if (keep[index]) { if (last?.kind === "lines") last.lines.push(line); else chunks.push({ kind: "lines", lines: [line] }); }
    else if (last?.kind === "skipped") last.count++;
    else chunks.push({ kind: "skipped", count: 1 });
  });
  return chunks;
}

// The body as compared: JSON pretty-printed so a change of formatting alone isn't a change.
export function comparableText(response: LabResponse) {
  if (response.isJson) return JSON.stringify(response.json, null, 2);
  return response.text ?? `Binary body, ${formatSize(response.bytes.length)}`;
}
