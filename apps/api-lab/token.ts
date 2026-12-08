// Reads JSON Web Tokens without any key: a signed JWT (three parts) is only encoded,
// so its header and claims can be shown as they are. An encrypted one (JWE, five parts)
// can't be read without its key, so only its header is shown. Signatures aren't checked.

type Json = Record<string, unknown>;
export type DecodedToken =
  | { kind: "jwt"; header: Json; payload: unknown; payloadText: string; signed: boolean }
  | { kind: "jwe"; header: Json };

// Where a Decode button opens from: `find` returns the token in a value (with any
// {{variables}} filled in and a "Bearer " prefix removed), or null if there isn't one.
export type TokenFinder = { find: (value: string) => string | null; open: (token: string, label: string) => void };

const SEGMENT = /^[A-Za-z0-9_-]*$/;
const isObject = (value: unknown): value is Json => value !== null && typeof value === "object" && !Array.isArray(value);

function segmentText(segment: string) {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
  const binary = atob(base64);
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
}
function segmentJson(segment: string): unknown {
  try { return JSON.parse(segmentText(segment)); } catch { return undefined; }
}

// Response trees and tables ask about every string they show, so answers are remembered.
const found = new Map<string, string | null>();

export function findToken(value: string): string | null {
  if (value.length < 20 || value.length > 100_000 || !value.includes(".")) return null;
  const cached = found.get(value);
  if (cached !== undefined) return cached;
  const token = value.trim().replace(/^bearer\s+/i, "").replace(/^(["'])(.*)\1$/, "$2");
  const parts = token.split(".");
  let result: string | null = null;
  if ((parts.length === 3 || parts.length === 5) && parts[0] && parts.every(part => SEGMENT.test(part))) {
    const header = segmentJson(parts[0]);
    const valid = isObject(header) && typeof header.alg === "string" && (parts.length === 3 ? !!parts[1] : typeof header.enc === "string");
    if (valid) result = token;
  }
  if (found.size > 2000) found.clear();
  found.set(value, result);
  return result;
}

export function decodeToken(token: string): DecodedToken | null {
  const parts = token.split(".");
  const header = segmentJson(parts[0]);
  if (!isObject(header)) return null;
  if (parts.length === 5) return { kind: "jwe", header };
  let payloadText: string;
  try { payloadText = segmentText(parts[1]); } catch { return null; }
  let payload: unknown = payloadText;
  try { payload = JSON.parse(payloadText); } catch { /* Shown as text. */ }
  return { kind: "jwt", header, payload, payloadText, signed: !!parts[2] };
}

/* Claims */

const LABELS: Record<string, string> = {
  iss: "Issuer", sub: "Subject", aud: "Audience", azp: "Authorized party", client_id: "Client",
  name: "Name", preferred_username: "Username", email: "Email", roles: "Roles", scope: "Scope", scp: "Scope",
  tid: "Tenant", sid: "Session", jti: "Token ID",
};
const TIMES: Record<string, string> = { exp: "Expires", nbf: "Not before", iat: "Issued", auth_time: "Signed in" };

// NumericDate is in seconds; some issuers use milliseconds by mistake.
const toMs = (value: number) => (value > 1e12 ? value : value * 1000);
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

export function relative(ms: number) {
  const seconds = Math.round(Math.abs(ms) / 1000);
  if (seconds < 90) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `${minutes} min`;
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (hours < 48) return rest && hours < 10 ? `${hours} h ${rest} min` : `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

export type Claim = { key: string; label: string; value: string; detail?: string };

// The claims people look for, in a fixed order, with times written out.
export function readableClaims(payload: unknown, now: number): Claim[] {
  if (!isObject(payload)) return [];
  const claims: Claim[] = [];
  for (const [key, label] of Object.entries(LABELS)) {
    const value = payload[key];
    if (value === undefined || value === null || value === "") continue;
    claims.push({ key, label, value: Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value) });
  }
  for (const [key, label] of Object.entries(TIMES)) {
    const value = payload[key];
    if (typeof value !== "number") continue;
    const at = toMs(value), offset = at - now;
    claims.push({ key, label, value: dateFormat.format(at), detail: offset >= 0 ? `in ${relative(offset)}` : `${relative(offset)} ago` });
  }
  return claims;
}

export type TokenState = { tone: "good" | "warn" | "bad" | "neutral"; text: string };

export function tokenState(payload: unknown, now: number): TokenState {
  if (!isObject(payload)) return { tone: "neutral", text: "The payload isn't JSON, so there's no expiry to read." };
  const exp = typeof payload.exp === "number" ? toMs(payload.exp) : null;
  const nbf = typeof payload.nbf === "number" ? toMs(payload.nbf) : null;
  if (exp !== null && exp <= now) return { tone: "bad", text: `Expired ${relative(now - exp)} ago` };
  if (nbf !== null && nbf > now) return { tone: "warn", text: `Not valid for another ${relative(nbf - now)}` };
  if (exp === null) return { tone: "neutral", text: "No expiry date: it's valid until the server stops accepting it" };
  const left = exp - now;
  return { tone: left < 5 * 60_000 ? "warn" : "good", text: `Valid, expires in ${relative(left)}` };
}
