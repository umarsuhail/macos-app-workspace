import assert from "node:assert/strict";
import { test } from "node:test";
import { parseImport, toGo, toHttpie, toPowerShell } from "./convert";
import { diffLines, foldDiff, normalizeRequest, type LabResponse } from "./model";
import { oauthCacheKey, oauthTokenRequest, prepare, readOAuthToken } from "./send";

const response = (status: number, body: string, contentType = "application/json"): LabResponse => {
  let json: unknown, isJson = false;
  try { json = JSON.parse(body); isJson = true; } catch { /* text */ }
  return { status, statusText: "", headers: [["Content-Type", contentType]], bytes: new TextEncoder().encode(body), text: body, json, isJson, contentType, ttfb: 1, total: 2, via: "server", finalUrl: "https://x.test", redirected: false, truncated: false };
};

/* GraphQL */

test("a GraphQL body is sent as JSON with the query and parsed variables", () => {
  const request = normalizeRequest({ method: "POST", url: "https://api.test/graphql", bodyMode: "graphql", bodyText: "query User($id: ID!) { user(id: $id) { name } }", graphqlVars: '{ "id": "{{userId}}", "limit": {{limit}} }' });
  const ready = prepare(request, { userId: "42", limit: "5" });
  assert.equal(ready.body.kind, "text");
  assert.deepEqual(JSON.parse((ready.body as { text: string }).text), { query: "query User($id: ID!) { user(id: $id) { name } }", variables: { id: "42", limit: 5 } });
  assert.equal(ready.headers.find(header => header.key === "Content-Type")?.value, "application/json");
  assert.equal(ready.bodyError, "");
});

test("GraphQL variables that aren't valid JSON stop the send with a message", () => {
  const ready = prepare(normalizeRequest({ method: "POST", url: "https://api.test/graphql", bodyMode: "graphql", bodyText: "{ me { id } }", graphqlVars: "{ id: 1 }" }), {});
  assert.match(ready.bodyError, /variables/i);
});

test("GraphQL without variables sends an empty variables object, and the field survives normalizing", () => {
  const request = normalizeRequest({ method: "POST", url: "https://api.test/graphql", bodyMode: "graphql", bodyText: "{ me { id } }" });
  assert.equal(request.bodyMode, "graphql");
  assert.equal(request.graphqlVars, "");
  assert.deepEqual(JSON.parse((prepare(request, {}).body as { text: string }).text), { query: "{ me { id } }", variables: {} });
});

test("a Postman GraphQL body imports as a GraphQL request", () => {
  const collection = { info: { name: "Gql" }, item: [{ name: "Me", request: { method: "POST", url: "https://api.test/graphql", body: { mode: "graphql", graphql: { query: "{ me { id } }", variables: '{"a":1}' } } } }] };
  const request = parseImport(JSON.stringify(collection)).collections[0].requests[0];
  assert.equal(request.bodyMode, "graphql");
  assert.equal(request.bodyText, "{ me { id } }");
  assert.deepEqual(JSON.parse(request.graphqlVars), { a: 1 });
});

/* OAuth 2.0 */

const oauth = { type: "oauth2" as const, tokenUrl: "https://auth.test/token", clientId: "{{client}}", clientSecret: "s3cret", scope: "read write", clientAuth: "body" as const };

test("the OAuth token request is a client credentials form post", () => {
  const request = oauthTokenRequest(normalizeRequest({ auth: oauth }).auth, { client: "app" });
  assert.equal(request.method, "POST");
  assert.equal(request.url, "https://auth.test/token");
  assert.equal(request.bodyMode, "form");
  assert.deepEqual(Object.fromEntries(request.form.map(row => [row.key, row.value])), { grant_type: "client_credentials", client_id: "app", client_secret: "s3cret", scope: "read write" });
});

test("with basic client authentication the client goes in the Authorization header", () => {
  const request = oauthTokenRequest(normalizeRequest({ auth: { ...oauth, clientAuth: "basic" } }).auth, { client: "app" });
  assert.equal(request.auth.type, "basic");
  assert.equal(request.auth.username, "app");
  assert.equal(request.auth.password, "s3cret");
  assert.deepEqual(request.form.map(row => row.key), ["grant_type", "scope"]);
});

test("a token response gives the token and when it runs out", () => {
  assert.deepEqual(readOAuthToken(response(200, '{"access_token":"abc","expires_in":3600}'), 1_000), { ok: true, token: "abc", expiresAt: 1_000 + 3_600_000 });
  assert.deepEqual(readOAuthToken(response(200, '{"access_token":"abc"}'), 1_000), { ok: true, token: "abc", expiresAt: null });
});

test("a token error explains what the server said", () => {
  const result = readOAuthToken(response(401, '{"error":"invalid_client","error_description":"Unknown client"}'), 0);
  assert.equal(result.ok, false);
  assert.match((result as { message: string }).message, /Unknown client/);
  assert.equal(readOAuthToken(response(200, "<html>"), 0).ok, false);
});

test("an OAuth request is sent with the token as a bearer header", () => {
  const request = normalizeRequest({ url: "https://api.test/me", auth: oauth });
  assert.equal(prepare(request, {}, "abc").headers.find(header => header.key === "Authorization")?.value, "Bearer abc");
  assert.equal(prepare(request, {}).headers.find(header => header.key === "Authorization")?.value, "Bearer <access token>");
});

test("the token cache key changes with the client, the scope and the variables", () => {
  const auth = normalizeRequest({ auth: oauth }).auth;
  assert.equal(oauthCacheKey(auth, { client: "a" }), oauthCacheKey(auth, { client: "a" }));
  assert.notEqual(oauthCacheKey(auth, { client: "a" }), oauthCacheKey(auth, { client: "b" }));
  assert.notEqual(oauthCacheKey(auth, {}), oauthCacheKey({ ...auth, scope: "read" }, {}));
});

test("Postman client credentials auth imports as OAuth 2.0", () => {
  const auth = { type: "oauth2", oauth2: [{ key: "grant_type", value: "client_credentials" }, { key: "accessTokenUrl", value: "https://auth.test/token" }, { key: "clientId", value: "app" }, { key: "clientSecret", value: "s" }, { key: "scope", value: "read" }, { key: "client_authentication", value: "body" }] };
  const request = parseImport(JSON.stringify({ info: { name: "C" }, auth, item: [{ name: "Me", request: { method: "GET", url: "https://api.test/me" } }] })).collections[0].requests[0];
  assert.deepEqual([request.auth.type, request.auth.tokenUrl, request.auth.clientId, request.auth.scope, request.auth.clientAuth], ["oauth2", "https://auth.test/token", "app", "read", "body"]);
});

/* Code export */

const sample = () => prepare(normalizeRequest({ method: "POST", url: "https://api.test/items?q=1", headers: [{ key: "X-Team", value: "it's", enabled: true }], bodyMode: "json", bodyText: '{"name":"Ada"}' }), {});

test("HTTPie code uses the method, URL, headers and raw body", () => {
  assert.equal(toHttpie(sample()), "http POST 'https://api.test/items?q=1' \\\n  'X-Team:it'\\''s' \\\n  'Content-Type:application/json' \\\n  --raw '{\"name\":\"Ada\"}'");
});

test("Go code builds an http.NewRequest with the body and headers", () => {
  const code = toGo(sample());
  assert.match(code, /http\.NewRequest\("POST", "https:\/\/api\.test\/items\?q=1", strings\.NewReader\("\{\\"name\\":\\"Ada\\"\}"\)\)/);
  assert.match(code, /req\.Header\.Set\("X-Team", "it's"\)/);
  assert.match(code, /package main/);
});

test("Go code for a multipart body keeps each file in its own block", () => {
  const ready = prepare(normalizeRequest({ method: "POST", url: "https://api.test/up", bodyMode: "multipart", form: [{ key: "a", value: "a.png", enabled: true, isFile: true }, { key: "b", value: "b.png", enabled: true, isFile: true }, { key: "note", value: "hi", enabled: true }] }), {});
  const code = toGo(ready);
  assert.equal(code.match(/\t\{\n\t\tfile, err := os\.Open/g)?.length, 2);
  assert.match(code, /writer\.WriteField\("note", "hi"\)/);
  assert.match(code, /req\.Header\.Set\("Content-Type", writer\.FormDataContentType\(\)\)/);
});

test("PowerShell code uses Invoke-RestMethod with single-quoted strings", () => {
  const code = toPowerShell(sample());
  assert.match(code, /Invoke-RestMethod -Uri 'https:\/\/api\.test\/items\?q=1' -Method Post/);
  assert.match(code, /'X-Team' = 'it''s'/);
  assert.match(code, /-Body '\{"name":"Ada"\}'/);
});

/* OpenAPI and HAR import */

const openapi = {
  openapi: "3.0.3",
  info: { title: "Pets" },
  servers: [{ url: "https://pets.test/v1" }],
  components: {
    securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
    schemas: { Pet: { type: "object", properties: { name: { type: "string", example: "Rex" }, age: { type: "integer" }, tags: { type: "array", items: { type: "string" } } } } },
  },
  security: [{ bearer: [] }],
  paths: {
    "/pets": {
      get: { tags: ["pets"], summary: "List pets", parameters: [{ name: "limit", in: "query", required: true, schema: { type: "integer", default: 20 } }, { name: "sort", in: "query", schema: { type: "string" } }] },
      post: { tags: ["pets"], operationId: "createPet", requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/Pet" } } } } },
    },
    "/pets/{petId}": {
      parameters: [{ name: "petId", in: "path", required: true }],
      delete: { summary: "Remove a pet", parameters: [{ name: "X-Trace", in: "header", schema: { type: "string", example: "t1" } }], security: [] },
    },
  },
};

test("an OpenAPI file becomes a collection, with the server as {{baseUrl}}", () => {
  const imported = parseImport(JSON.stringify(openapi));
  assert.equal(imported.collections.length, 1);
  const [collection] = imported.collections;
  assert.equal(collection.name, "Pets");
  assert.deepEqual(collection.requests.map(request => `${request.method} ${request.name}`), ["GET pets / List pets", "POST pets / createPet", "DELETE Remove a pet"]);
  assert.deepEqual(imported.envs[0].vars.map(row => [row.key, row.value]), [["baseUrl", "https://pets.test/v1"]]);
  assert.match(imported.summary, /3 requests/);
});

test("OpenAPI parameters, bodies and security carry over", () => {
  const [list, create, remove] = parseImport(JSON.stringify(openapi)).collections[0].requests;
  assert.equal(list.url, "{{baseUrl}}/pets?limit=20");
  assert.deepEqual(list.params.map(row => [row.key, row.value, row.enabled]), [["limit", "20", true], ["sort", "", false]]);
  assert.equal(list.auth.type, "bearer");
  assert.equal(list.auth.token, "{{token}}");
  assert.equal(create.bodyMode, "json");
  assert.deepEqual(JSON.parse(create.bodyText), { name: "Rex", age: 0, tags: ["string"] });
  assert.equal(remove.url, "{{baseUrl}}/pets/{{petId}}");
  assert.deepEqual(remove.headers.map(row => [row.key, row.value]), [["X-Trace", "t1"]]);
  assert.equal(remove.auth.type, "none");
});

test("a Swagger 2 file uses its host and base path", () => {
  const swagger = { swagger: "2.0", info: { title: "Old" }, host: "old.test", basePath: "/api", schemes: ["https"], paths: { "/ping": { get: { operationId: "ping" } } } };
  const imported = parseImport(JSON.stringify(swagger));
  assert.equal(imported.envs[0].vars[0].value, "https://old.test/api");
  assert.equal(imported.collections[0].requests[0].url, "{{baseUrl}}/ping");
});

test("a HAR file keeps the API calls and drops page assets and browser headers", () => {
  const har = { log: { entries: [
    { _resourceType: "fetch", request: { method: "POST", url: "https://app.test/api/login", headers: [{ name: ":authority", value: "app.test" }, { name: "Content-Type", value: "application/json" }, { name: "X-Csrf", value: "1" }, { name: "sec-ch-ua", value: "x" }, { name: "Content-Length", value: "9" }], postData: { mimeType: "application/json", text: '{"a":1}' } } },
    { _resourceType: "image", request: { method: "GET", url: "https://app.test/logo.png", headers: [] } },
    { request: { method: "GET", url: "https://app.test/app.js", headers: [] } },
    { request: { method: "GET", url: "https://app.test/api/me?full=1", headers: [] } },
  ] } };
  const imported = parseImport(JSON.stringify(har));
  const requests = imported.collections[0].requests;
  assert.deepEqual(requests.map(request => `${request.method} ${request.url}`), ["POST https://app.test/api/login", "GET https://app.test/api/me?full=1"]);
  assert.deepEqual(requests[0].headers.map(row => row.key), ["X-Csrf"]);
  assert.equal(requests[0].bodyMode, "json");
  assert.equal(requests[0].bodyText, '{"a":1}');
  assert.deepEqual(requests[1].params.map(row => [row.key, row.value]), [["full", "1"]]);
  assert.equal(imported.collections[0].name, "app.test");
});

/* Comparing responses */

test("diffLines marks added and removed lines and keeps the rest", () => {
  assert.deepEqual(diffLines("a\nb\nc", "a\nc\nd"), [{ kind: "same", text: "a" }, { kind: "remove", text: "b" }, { kind: "same", text: "c" }, { kind: "add", text: "d" }]);
  assert.deepEqual(diffLines("same", "same"), [{ kind: "same", text: "same" }]);
});

test("diffLines gives up on very large bodies instead of freezing", () => {
  const big = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join("\n");
  assert.equal(diffLines(big, `${big}\nmore`.replace("line 10\n", "")), null);
});

test("foldDiff keeps context around changes and folds the rest", () => {
  const lines = diffLines(["a", "b", "c", "d", "e", "f", "g", "h"].join("\n"), ["a", "b", "c", "d", "e", "f", "g", "X"].join("\n"))!;
  assert.deepEqual(foldDiff(lines, 2).map(chunk => (chunk.kind === "skipped" ? chunk.count : chunk.lines.map(line => line.text).join(""))), [5, "fghX"]);
});
