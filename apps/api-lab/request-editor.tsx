"use client";

import { useMemo, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { COMMON_HEADERS, KVTable, TokenChip, VarInput } from "./fields";
import { formatJson, jsonError, uid, type AuthType, type BodyMode, type Capture, type Check, type CheckKind, type Collection, type Panel, type Route, type Tab } from "./model";
import type { Prepared } from "./send";
import type { TokenFinder } from "./token";

const PANELS: { id: Panel; label: string }[] = [
  { id: "params", label: "Params" }, { id: "headers", label: "Headers" }, { id: "auth", label: "Auth" }, { id: "body", label: "Body" }, { id: "checks", label: "Checks" }, { id: "settings", label: "Settings" },
];

type EditorProps = {
  tab: Tab;
  oauth: OAuthStatus;
  prepared: Prepared;
  vars: string[];
  collections: Collection[];
  savedCollectionId?: string;
  tokens: TokenFinder;
  update: (change: Partial<Tab>) => void;
  onParamsChange: (params: Tab["params"]) => void;
  onMoveTo: (collectionId: string) => void;
};

function PanelBadge({ tab, panel }: { tab: Tab; panel: Panel }) {
  const active = (rows: { enabled: boolean; key?: string }[]) => rows.filter(row => row.enabled && row.key).length;
  if (panel === "params" && active(tab.params)) return <small>{active(tab.params)}</small>;
  if (panel === "headers" && active(tab.headers)) return <small>{active(tab.headers)}</small>;
  if (panel === "checks" && tab.checks.filter(check => check.enabled).length + tab.captures.length) return <small>{tab.checks.filter(check => check.enabled).length + tab.captures.length}</small>;
  if ((panel === "auth" && tab.auth.type !== "none") || (panel === "body" && tab.bodyMode !== "none")) return <i aria-label="in use" />;
  return null;
}

function BodyEditor({ tab, vars, tokens, update }: { tab: Tab; vars: string[]; tokens: TokenFinder; update: (change: Partial<Tab>) => void }) {
  const error = useMemo(() => (tab.bodyMode === "json" ? jsonError(tab.bodyText) : ""), [tab.bodyMode, tab.bodyText]);
  const varsError = useMemo(() => (tab.bodyMode === "graphql" ? jsonError(tab.graphqlVars) : ""), [tab.bodyMode, tab.graphqlVars]);
  const modes: { id: BodyMode; label: string }[] = [{ id: "none", label: "None" }, { id: "json", label: "JSON" }, { id: "graphql", label: "GraphQL" }, { id: "text", label: "Text" }, { id: "form", label: "Form" }, { id: "multipart", label: "Multipart" }];

  // Tab indents in a code field instead of leaving it.
  const indent = (field: "bodyText" | "graphqlVars") => (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Tab" || event.shiftKey) return;
    event.preventDefault();
    const element = event.currentTarget, start = element.selectionStart, current = tab[field];
    update({ [field]: `${current.slice(0, start)}  ${current.slice(element.selectionEnd)}` });
    requestAnimationFrame(() => element.setSelectionRange(start + 2, start + 2));
  };
  // GraphQL is sent as a POST, so picking it on a GET request switches the method too.
  const pick = (mode: BodyMode) => update(mode === "graphql" && (tab.method === "GET" || tab.method === "HEAD") ? { bodyMode: mode, method: "POST" } : { bodyMode: mode });

  return (
    <div className="lab-body-editor">
      <div className="lab-body-tools">
        <div className="lab-segment" role="group" aria-label="Body type">
          {modes.map(mode => <button key={mode.id} type="button" className={tab.bodyMode === mode.id ? "active" : ""} aria-pressed={tab.bodyMode === mode.id} onClick={() => pick(mode.id)}>{mode.label}</button>)}
        </div>
        {tab.bodyMode === "json" && <button type="button" className="lab-link" disabled={!!error || !tab.bodyText.trim()} onClick={() => update({ bodyText: formatJson(tab.bodyText) })}>Format</button>}
        {tab.bodyMode === "graphql" && <button type="button" className="lab-link" disabled={!!varsError || !tab.graphqlVars.trim()} onClick={() => update({ graphqlVars: formatJson(tab.graphqlVars) })}>Format variables</button>}
        {(tab.method === "GET" || tab.method === "HEAD") && tab.bodyMode !== "none" && <span className="lab-warn">{tab.method} requests can&apos;t carry a body from here, so this won&apos;t be sent.</span>}
      </div>
      {(tab.bodyMode === "json" || tab.bodyMode === "text") && (
        <>
          <textarea className="lab-code" aria-label="Request body" spellCheck={false} placeholder={tab.bodyMode === "json" ? '{\n  "name": "Ada",\n  "id": {{userId}}\n}' : "Request body"} value={tab.bodyText} onChange={event => update({ bodyText: event.target.value })} onKeyDown={indent("bodyText")} />
          {error && <p className="lab-json-error" role="status">{error}</p>}
        </>
      )}
      {tab.bodyMode === "graphql" && (
        <div className="lab-graphql">
          <label><span>Query</span>
            <textarea className="lab-code" aria-label="GraphQL query" spellCheck={false} placeholder={"query User($id: ID!) {\n  user(id: $id) {\n    name\n  }\n}"} value={tab.bodyText} onChange={event => update({ bodyText: event.target.value })} onKeyDown={indent("bodyText")} />
          </label>
          <label><span>Variables</span>
            <textarea className="lab-code" aria-label="GraphQL variables" spellCheck={false} placeholder={'{\n  "id": "{{userId}}"\n}'} value={tab.graphqlVars} onChange={event => update({ graphqlVars: event.target.value })} onKeyDown={indent("graphqlVars")} />
            {varsError && <p className="lab-json-error" role="status">{varsError}</p>}
          </label>
        </div>
      )}
      {(tab.bodyMode === "form" || tab.bodyMode === "multipart") && <KVTable label="Form fields" rows={tab.form} vars={vars} keyPlaceholder="Field" allowFiles={tab.bodyMode === "multipart"} tokens={tokens} onChange={form => update({ form })} />}
      {tab.bodyMode === "none" && <p className="lab-muted lab-panel-note">This request has no body. Pick a type above to add one.</p>}
    </div>
  );
}

export type OAuthStatus = { token?: string; state: string; busy: boolean; refresh: () => void };

function AuthEditor({ tab, vars, tokens, oauth, update }: { tab: Tab; vars: string[]; tokens: TokenFinder; oauth: OAuthStatus; update: (change: Partial<Tab>) => void }) {
  const { auth } = tab;
  const set = (change: Partial<Tab["auth"]>) => update({ auth: { ...auth, ...change } });
  return (
    <div className="lab-form">
      <label><span>Type</span>
        <select value={auth.type} onChange={event => set({ type: event.target.value as AuthType })}>
          <option value="none">None</option><option value="bearer">Bearer token</option><option value="basic">Username and password</option><option value="apikey">API key</option><option value="oauth2">OAuth 2.0 (client credentials)</option>
        </select>
      </label>
      {auth.type === "bearer" && <label><span>Token</span><VarInput value={auth.token} vars={vars} placeholder="Paste a token or use {{token}}" onChange={token => set({ token })} /><TokenChip value={auth.token} label="the Auth token" tokens={tokens} /></label>}
      {auth.type === "basic" && <>
        <label><span>Username</span><VarInput value={auth.username} vars={vars} onChange={username => set({ username })} /></label>
        <label><span>Password</span><VarInput type="password" value={auth.password} vars={vars} onChange={password => set({ password })} /></label>
      </>}
      {auth.type === "apikey" && <>
        <label><span>Name</span><VarInput value={auth.key} vars={vars} placeholder="X-API-Key" onChange={key => set({ key })} /></label>
        <label><span>Value</span><VarInput value={auth.value} vars={vars} onChange={value => set({ value })} /><TokenChip value={auth.value} label="the API key" tokens={tokens} /></label>
        <label><span>Send in</span><select value={auth.placement} onChange={event => set({ placement: event.target.value as "header" | "query" })}><option value="header">Header</option><option value="query">Query string</option></select></label>
      </>}
      {auth.type === "oauth2" && <>
        <label><span>Token URL</span><VarInput value={auth.tokenUrl} vars={vars} placeholder="https://auth.example.com/oauth/token" onChange={tokenUrl => set({ tokenUrl })} /></label>
        <label><span>Client ID</span><VarInput value={auth.clientId} vars={vars} onChange={clientId => set({ clientId })} /></label>
        <label><span>Client secret</span><VarInput type="password" value={auth.clientSecret} vars={vars} onChange={clientSecret => set({ clientSecret })} /></label>
        <label><span>Scope</span><VarInput value={auth.scope} vars={vars} placeholder="Optional, such as read write" onChange={scope => set({ scope })} /></label>
        <label><span>Send client as</span><select value={auth.clientAuth} onChange={event => set({ clientAuth: event.target.value as "body" | "basic" })}><option value="body">Fields in the token request</option><option value="basic">Basic auth header</option></select></label>
        <div className="lab-oauth-state">
          <p className="lab-muted">{oauth.state}</p>
          {oauth.token && <TokenChip value={oauth.token} label="the OAuth access token" tokens={tokens} />}
          <button type="button" className="lab-link" disabled={!auth.tokenUrl.trim() || oauth.busy} onClick={oauth.refresh}>{oauth.token ? "Get a new token" : "Get token now"}</button>
        </div>
      </>}
      {auth.type === "none" && <p className="lab-muted lab-panel-note">No credentials are added to this request.</p>}
    </div>
  );
}

const CHECK_KINDS: { id: CheckKind; label: string; target?: string; value: string }[] = [
  { id: "status", label: "Status is", value: "200, 2xx or 200,201" },
  { id: "time", label: "Faster than (ms)", value: "500" },
  { id: "contains", label: "Body contains", value: "Text" },
  { id: "json", label: "JSON value", target: "data.items[0].id", value: "Equals (blank: exists)" },
  { id: "header", label: "Header", target: "Content-Type", value: "Contains (blank: exists)" },
];

function ChecksEditor({ tab, vars, update }: { tab: Tab; vars: string[]; update: (change: Partial<Tab>) => void }) {
  const edit = (id: string, change: Partial<Check>) => update({ checks: tab.checks.map(check => (check.id === id ? { ...check, ...change } : check)) });
  const editCapture = (id: string, change: Partial<Capture>) => update({ captures: tab.captures.map(capture => (capture.id === id ? { ...capture, ...change } : capture)) });
  return (
    <div className="lab-checks">
      <section>
        <h3>Checks <small>tested after every send</small></h3>
        {tab.checks.map(check => {
          const kind = CHECK_KINDS.find(item => item.id === check.kind)!;
          return (
            <div className="lab-check-row" key={check.id}>
              <input type="checkbox" aria-label="Enable check" checked={check.enabled} onChange={event => edit(check.id, { enabled: event.target.checked })} />
              <select aria-label="Check type" value={check.kind} onChange={event => edit(check.id, { kind: event.target.value as CheckKind, target: "", value: "" })}>{CHECK_KINDS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
              {kind.target && <VarInput aria-label={kind.label} placeholder={kind.target} value={check.target} vars={vars} onChange={target => edit(check.id, { target })} />}
              <VarInput aria-label="Expected value" placeholder={kind.value} value={check.value} vars={vars} onChange={value => edit(check.id, { value })} />
              <button type="button" className="lab-icon" aria-label="Remove check" title="Remove" onClick={() => update({ checks: tab.checks.filter(item => item.id !== check.id) })}><X size={13} /></button>
            </div>
          );
        })}
        <div className="lab-add-row">
          <button type="button" className="lab-link" onClick={() => update({ checks: [...tab.checks, { id: uid(), kind: "status", target: "", value: "2xx", enabled: true }] })}><Plus size={12} /> Add check</button>
          <span className="lab-muted">or hover over a value in the response and choose Check</span>
        </div>
      </section>
      <section>
        <h3>Variables from the response <small>updated after every send</small></h3>
        {tab.captures.map(capture => (
          <div className="lab-check-row" key={capture.id}>
            <input aria-label="JSON path" placeholder="data.token" value={capture.path} spellCheck={false} onChange={event => editCapture(capture.id, { path: event.target.value })} />
            <span className="lab-muted">into</span>
            <input aria-label="Variable name" placeholder="token" value={capture.name} spellCheck={false} onChange={event => editCapture(capture.id, { name: event.target.value })} />
            <button type="button" className="lab-icon" aria-label="Remove variable" title="Remove" onClick={() => update({ captures: tab.captures.filter(item => item.id !== capture.id) })}><X size={13} /></button>
          </div>
        ))}
        <div className="lab-add-row">
          <button type="button" className="lab-link" onClick={() => update({ captures: [...tab.captures, { id: uid(), name: "", path: "" }] })}><Plus size={12} /> Add variable</button>
          <span className="lab-muted">useful for login tokens: later requests can use {"{{token}}"}</span>
        </div>
      </section>
    </div>
  );
}

function SettingsEditor({ tab, collections, savedCollectionId, update, onMoveTo }: Pick<EditorProps, "tab" | "collections" | "savedCollectionId" | "update" | "onMoveTo">) {
  return (
    <div className="lab-form">
      <label><span>Name</span><input value={tab.name} placeholder="Named from the URL if left blank" onChange={event => update({ name: event.target.value })} /></label>
      {tab.savedId && savedCollectionId && <label><span>Saved in</span><select value={savedCollectionId} onChange={event => onMoveTo(event.target.value)}>{collections.map(collection => <option key={collection.id} value={collection.id}>{collection.name}</option>)}</select></label>}
      <label><span>Send through</span>
        <select value={tab.route} onChange={event => update({ route: event.target.value as Route })}>
          <option value="auto">Automatic</option><option value="server">Server (no CORS limits)</option><option value="browser">Browser (to test CORS)</option>
        </select>
      </label>
      <label><span>Timeout (seconds)</span><input type="number" min={1} max={120} value={Math.round(tab.timeoutMs / 1000)} onChange={event => update({ timeoutMs: Math.max(1, Number(event.target.value) || 1) * 1000 })} /></label>
      <label className="lab-inline"><input type="checkbox" checked={tab.followRedirects} onChange={event => update({ followRedirects: event.target.checked })} /><span>Follow redirects</span></label>
    </div>
  );
}

export function RequestEditor({ tab, oauth, prepared, vars, collections, savedCollectionId, tokens, update, onParamsChange, onMoveTo }: EditorProps) {
  const automatic = prepared.headers.filter(header => header.source !== "yours");
  const source = { auth: "from Auth", body: "from Body", default: "default" };
  return (
    <div className="lab-request">
      <div className="lab-tabs-small" role="tablist" aria-label="Request">
        {PANELS.map(panel => (
          <button key={panel.id} type="button" role="tab" aria-selected={tab.panel === panel.id} className={tab.panel === panel.id ? "active" : ""} onClick={() => update({ panel: panel.id })}>{panel.label}<PanelBadge tab={tab} panel={panel.id} /></button>
        ))}
      </div>
      <div className="lab-panel">
        {tab.panel === "params" && <KVTable label="Query parameters" rows={tab.params} vars={vars} keyPlaceholder="Parameter" tokens={tokens} onChange={onParamsChange} />}
        {tab.panel === "headers" && (
          <>
            <KVTable label="Headers" rows={tab.headers} vars={vars} keyPlaceholder="Header" keyList="lab-header-names" tokens={tokens} onChange={headers => update({ headers })} />
            <datalist id="lab-header-names">{COMMON_HEADERS.map(name => <option key={name} value={name} />)}</datalist>
            {automatic.length > 0 && (
              <div className="lab-auto-headers">
                <h3>Also sent automatically</h3>
                {automatic.map(header => <p key={header.key}><b>{header.key}</b><span>{header.source === "auth" ? "••••••" : header.value}</span><small>{source[header.source as keyof typeof source]}</small></p>)}
              </div>
            )}
          </>
        )}
        {tab.panel === "auth" && <AuthEditor tab={tab} vars={vars} tokens={tokens} oauth={oauth} update={update} />}
        {tab.panel === "body" && <BodyEditor tab={tab} vars={vars} tokens={tokens} update={update} />}
        {tab.panel === "checks" && <ChecksEditor tab={tab} vars={vars} update={update} />}
        {tab.panel === "settings" && <SettingsEditor tab={tab} collections={collections} savedCollectionId={savedCollectionId} update={update} onMoveTo={onMoveTo} />}
      </div>
    </div>
  );
}
