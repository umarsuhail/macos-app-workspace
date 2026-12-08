"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Code, Columns2, LoaderCircle, PanelLeft, Plus, Rows2, Save, Send, Settings2, Square, X } from "lucide-react";
import { looksLikeCurl, parseCurl, parseImport, toExport } from "./convert";
import { CodeDialog, EnvDialog, TokenDialog } from "./dialogs";
import { VarInput } from "./fields";
import { applyCaptures, evaluateChecks, HISTORY_LIMIT, historyEntry, isBlank, loadStore, METHODS, newTab, paramsFromUrl, requestData, resolve, runCaptures, sameRequest, saveStore, uid, urlFromParams, varsOf, type Collection, type Env, type HistoryEntry, type RequestData, type Saved, type Store, type Tab } from "./model";
import { RequestEditor } from "./request-editor";
import { ResponseView, type TabResult } from "./response-view";
import { execute, prepare } from "./send";
import { InlineName, Sidebar, type RunResult } from "./sidebar";
import { findToken, type TokenFinder } from "./token";
import "./api-lab.css";

const EXAMPLE_URL = "https://jsonplaceholder.typicode.com/todos/1";
const NARROW_WIDTH = 760; // Matches the container query in api-lab.css.

function defaultName(request: RequestData) {
  try { const { pathname, hostname } = new URL(request.url.includes("://") ? request.url : `https://${request.url}`); return pathname === "/" ? hostname : pathname; }
  catch { return request.url || "Untitled"; }
}
const tabTitle = (tab: Tab) => tab.name || defaultName(tab) || "Untitled";

type Notice = { id: string; text: string; undo?: () => void };

export default function ApiLab() {
  const [store, setStore] = useState<Store | null>(null);
  useEffect(() => {
    const load = () => setStore(loadStore());
    load();
  }, []);
  if (!store) return <div className="app-loading" aria-label="Loading"><span /><span /><span /></div>;
  return <Lab initial={store} />;
}

function Lab({ initial }: { initial: Store }) {
  const [store, setStore] = useState(initial);
  const [results, setResults] = useState<Record<string, TabResult>>({});
  const [sending, setSending] = useState<Record<string, number>>({});
  const [runResults, setRunResults] = useState<Record<string, RunResult>>({});
  const [runningCollection, setRunningCollection] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: "code" } | { kind: "env"; focusVar?: string } | { kind: "token"; token: string; label: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const root = useRef<HTMLDivElement>(null);
  const urlInput = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const controllers = useRef<Record<string, AbortController>>({});
  const runCancelled = useRef(false);
  const latestStore = useRef(store);

  const tab = store.tabs.find(item => item.id === store.activeTab) ?? store.tabs[0];
  const env = store.envs.find(item => item.id === store.activeEnv) ?? null;
  const vars = useMemo(() => varsOf(env), [env]);
  const varNames = useMemo(() => Object.keys(vars), [vars]);
  const prepared = useMemo(() => prepare(tab, vars), [tab, vars]);
  const savedLocation = useMemo(() => {
    for (const collection of store.collections) {
      const saved = collection.requests.find(request => request.id === tab.savedId);
      if (saved) return { collection, saved };
    }
    return null;
  }, [store.collections, tab.savedId]);

  /* Persistence: debounced while typing, and flushed on close or reload. */
  useEffect(() => {
    latestStore.current = store;
    const timer = setTimeout(() => { if (!saveStore(store)) show("Browser storage is full, so recent changes won't be kept."); }, 300);
    return () => clearTimeout(timer);
  }, [store]);
  useEffect(() => {
    const flush = () => { saveStore(latestStore.current); };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { root.current?.querySelector(".lab-tab.active")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [store.activeTab]);
  // On narrow screens the sidebar sits over the app, so it starts closed there.
  const isNarrow = () => (root.current?.clientWidth ?? Infinity) < NARROW_WIDTH;
  const hideSidebar = () => setStore(current => ({ ...current, sidebar: false }));
  useEffect(() => { if ((root.current?.clientWidth ?? Infinity) < NARROW_WIDTH) hideSidebar(); }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.undo ? 8000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function show(text: string, undo?: () => void) { setNotice({ id: uid(), text, undo }); }
  function withUndo(text: string) {
    const before = latestStore.current;
    return () => show(text, () => { setStore(before); setNotice(null); });
  }

  const patchTab = (id: string, change: Partial<Tab>) => setStore(current => ({ ...current, tabs: current.tabs.map(item => (item.id === id ? { ...item, ...change } : item)) }));
  const updateTab = (change: Partial<Tab>) => patchTab(tab.id, change);

  function setUrl(url: string) { updateTab({ url, params: paramsFromUrl(url, tab.params) }); }
  function setParams(params: Tab["params"]) { updateTab({ params, url: urlFromParams(tab.url, params) }); }

  function addTab(data?: Partial<RequestData>, savedId?: string) {
    const created = newTab(data, savedId);
    setStore(current => {
      const active = current.tabs.find(item => item.id === current.activeTab);
      const tabs = active && isBlank(active) && !results[active.id] && (data || savedId) ? current.tabs.map(item => (item.id === active.id ? created : item)) : [...current.tabs, created];
      return { ...current, tabs, activeTab: created.id };
    });
    requestAnimationFrame(() => urlInput.current?.focus());
    return created;
  }

  function closeTab(id: string) {
    const closing = store.tabs.find(item => item.id === id);
    const undo = closing && !isBlank(closing) && (!closing.savedId || closing.savedId && !sameRequest(closing, findSaved(closing.savedId) ?? closing)) ? withUndo(`Closed "${tabTitle(closing)}"`) : null;
    controllers.current[id]?.abort();
    setStore(current => {
      const index = current.tabs.findIndex(item => item.id === id);
      const tabs = current.tabs.filter(item => item.id !== id);
      if (!tabs.length) { const fresh = newTab(); return { ...current, tabs: [fresh], activeTab: fresh.id }; }
      return { ...current, tabs, activeTab: current.activeTab === id ? tabs[Math.max(0, index - 1)].id : current.activeTab };
    });
    undo?.();
  }

  const findSaved = (id: string) => store.collections.flatMap(collection => collection.requests).find(request => request.id === id);

  function openSaved(request: Saved) {
    const existing = store.tabs.find(item => item.savedId === request.id);
    if (existing) setStore(current => ({ ...current, activeTab: existing.id }));
    else addTab(request, request.id);
  }

  function saveTab() {
    const data = requestData(tab);
    if (!data.name) data.name = defaultName(data);
    if (savedLocation) {
      setStore(current => ({
        ...current,
        tabs: current.tabs.map(item => (item.id === tab.id ? { ...item, name: data.name } : item)),
        collections: current.collections.map(collection => ({ ...collection, requests: collection.requests.map(request => (request.id === tab.savedId ? { ...data, id: request.id } : request)) })),
      }));
      show(`Saved "${data.name}"`);
      return;
    }
    const savedId = uid();
    const target = store.collections[0]?.id ?? uid();
    const undo = withUndo(`Saved "${data.name}" to ${store.collections[0]?.name ?? "My requests"}. Double-click its name to rename.`);
    setStore(current => {
      const collections: Collection[] = current.collections.length ? current.collections : [{ id: target, name: "My requests", open: true, requests: [] }];
      return {
        ...current,
        tabs: current.tabs.map(item => (item.id === tab.id ? { ...item, name: data.name, savedId } : item)),
        collections: collections.map(collection => (collection.id === target ? { ...collection, open: true, requests: [...collection.requests, { ...data, id: savedId }] } : collection)),
      };
    });
    undo();
  }

  function moveSaved(collectionId: string) {
    if (!savedLocation) return;
    setStore(current => ({
      ...current,
      collections: current.collections.map(collection => {
        const without = collection.requests.filter(request => request.id !== savedLocation.saved.id);
        return { ...collection, requests: collection.id === collectionId ? [...without, savedLocation.saved] : without };
      }),
    }));
  }

  function setRequests(collectionId: string, change: (requests: Saved[]) => Saved[]) {
    setStore(current => ({ ...current, collections: current.collections.map(collection => (collection.id === collectionId ? { ...collection, requests: change(collection.requests) } : collection)) }));
  }

  /* Sending */

  function finishResponse(tabId: string, request: RequestData, outcome: Awaited<ReturnType<typeof execute>>) {
    delete controllers.current[tabId];
    setSending(current => { const next = { ...current }; delete next[tabId]; return next; });
    if (!outcome.ok && outcome.cancelled) return;

    if (!outcome.ok) {
      setResults(current => ({ ...current, [tabId]: { failure: outcome.failure, at: Date.now() } }));
      addHistory(historyEntry(request, null, null));
      return;
    }
    const { response } = outcome;
    const checks = evaluateChecks(request.checks, response, latestVars());
    const captured = runCaptures(request.captures, response);
    setResults(current => ({ ...current, [tabId]: { response, checks, captured: Object.keys(captured), at: Date.now() } }));
    addHistory(historyEntry(request, response.status, response.total));
    if (Object.keys(captured).length) storeCaptured(captured);
  }

  const latestVars = () => varsOf(latestStore.current.envs.find(item => item.id === latestStore.current.activeEnv));
  const addHistory = (entry: HistoryEntry) => setStore(current => ({ ...current, history: [entry, ...current.history].slice(0, HISTORY_LIMIT) }));

  function storeCaptured(captured: Record<string, string>) {
    setStore(current => {
      if (!current.envs.length) {
        const created: Env = applyCaptures({ id: uid(), name: "Local", vars: [] }, captured);
        return { ...current, envs: [created], activeEnv: created.id };
      }
      const activeId = current.activeEnv ?? current.envs[0].id;
      return { ...current, activeEnv: activeId, envs: current.envs.map(item => (item.id === activeId ? applyCaptures(item, captured) : item)) };
    });
  }

  async function send(target: Tab = tab) {
    if (controllers.current[target.id]) { controllers.current[target.id].abort(); return; }
    const ready = prepare(target, vars);
    if (ready.urlError) {
      setResults(current => ({ ...current, [target.id]: { failure: { title: "This request isn't ready to send", detail: ready.urlError }, at: Date.now() } }));
      return;
    }
    const controller = new AbortController();
    controllers.current[target.id] = controller;
    setSending(current => ({ ...current, [target.id]: Date.now() }));
    const outcome = await execute(target, ready, controller.signal);
    finishResponse(target.id, target, outcome);
  }

  async function runCollection(collectionId: string) {
    const collection = store.collections.find(item => item.id === collectionId);
    if (!collection) return;
    runCancelled.current = false;
    setRunningCollection(collectionId);
    setRunResults(current => { const next = { ...current }; for (const request of collection.requests) delete next[request.id]; return next; });
    const runVars = { ...vars };
    const allCaptured: Record<string, string> = {};
    let passed = 0, failed = 0;
    const controller = new AbortController();
    controllers.current[collectionId] = controller;
    for (const request of collection.requests) {
      if (runCancelled.current) break;
      setRunResults(current => ({ ...current, [request.id]: { state: "running", detail: "Running" } }));
      const ready = prepare(request, runVars);
      const outcome = ready.urlError ? { ok: false as const, failure: { title: "Not ready", detail: ready.urlError } } : await execute(request, ready, controller.signal);
      if (!outcome.ok && "cancelled" in outcome && outcome.cancelled) break;
      let result: RunResult;
      if (!outcome.ok) result = { state: "fail", detail: outcome.failure.detail };
      else {
        const checks = evaluateChecks(request.checks, outcome.response, runVars);
        const failing = checks.filter(check => !check.pass);
        const healthy = checks.length ? !failing.length : outcome.response.status < 400;
        result = { state: healthy ? "pass" : "fail", detail: failing.length ? `${outcome.response.status}: failed ${failing.map(check => check.label).join("; ")}` : `${outcome.response.status} in ${outcome.response.total} ms` };
        const captured = runCaptures(request.captures, outcome.response);
        Object.assign(runVars, captured);
        Object.assign(allCaptured, captured);
      }
      if (result.state === "pass") passed++; else failed++;
      setRunResults(current => ({ ...current, [request.id]: result }));
    }
    delete controllers.current[collectionId];
    if (Object.keys(allCaptured).length) storeCaptured(allCaptured);
    setRunningCollection(null);
    show(runCancelled.current ? "Run stopped." : `${collection.name}: ${passed} passed, ${failed} failed.`);
  }

  function stopRun() {
    runCancelled.current = true;
    if (runningCollection) controllers.current[runningCollection]?.abort();
  }

  /* Response actions */

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); show(`${what} copied`); }
    catch { show("The browser blocked copying to the clipboard."); }
  }
  const decode = (token: string, label: string) => setDialog({ kind: "token", token, label });
  // Request fields may hold {{token}}, so variables are filled in before looking for a JWT.
  const tokens: TokenFinder = { find: value => findToken(value.includes("{{") ? resolve(value, vars) : value), open: decode };
  const treeActions = {
    copy,
    decode,
    addCheck(path: string, value: unknown) {
      const expected = value !== null && typeof value === "object" ? "" : typeof value === "string" ? value : JSON.stringify(value);
      if (!tab.checks.some(check => check.kind === "json" && check.target === path)) updateTab({ checks: [...tab.checks, { id: uid(), kind: "json", target: path, value: expected, enabled: true }] });
      show(expected ? `Check added: ${path} equals ${expected}` : `Check added: ${path} exists`);
    },
    capture(path: string) {
      const name = /([A-Za-z_$][\w$-]*)["'\]]*(?:\[\d+\])*$/.exec(path)?.[1] ?? "value";
      if (!tab.captures.some(item => item.path === path)) updateTab({ captures: [...tab.captures, { id: uid(), name, path }] });
      const response = results[tab.id]?.response;
      if (response) storeCaptured(runCaptures([{ id: "now", name, path }], response));
      show(`Saved as {{${name}}}. It updates on every send. Rename it in Checks.`);
    },
  };

  /* Import and export */

  async function importFile(file: File) {
    try {
      const imported = parseImport(await file.text());
      const undo = withUndo(`Imported ${imported.summary}`);
      setStore(current => ({ ...current, collections: [...current.collections, ...imported.collections], envs: [...current.envs, ...imported.envs], activeEnv: current.activeEnv ?? imported.envs[0]?.id ?? null }));
      undo();
    } catch (error) {
      show(error instanceof SyntaxError ? "That file isn't valid JSON." : error instanceof Error ? error.message : "Couldn't import that file.");
    }
  }
  function exportData() {
    const url = URL.createObjectURL(new Blob([toExport(store.collections, store.envs)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "api-lab-export.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    show("Exported. The file includes any secrets saved in your requests and environments.");
  }

  /* Keyboard: only while this app's window is the focused one. */
  const shortcuts = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    shortcuts.current = event => {
      const owner = root.current?.closest(".window");
      if (owner && !owner.classList.contains("window-focused")) return;
      if (root.current?.querySelector("dialog[open]")) return;
      const command = event.ctrlKey || event.metaKey;
      if (command && event.key === "Enter") { event.preventDefault(); void send(); }
      else if (command && event.key.toLowerCase() === "s") { event.preventDefault(); saveTab(); }
      else if (command && event.key.toLowerCase() === "l") { event.preventDefault(); urlInput.current?.focus(); urlInput.current?.select(); }
      else if (event.altKey && event.code === "KeyT") { event.preventDefault(); addTab(); }
      else if (event.altKey && event.code === "KeyW") { event.preventDefault(); closeTab(tab.id); }
    };
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => shortcuts.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function onUrlPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text");
    if (!looksLikeCurl(pasted)) return;
    event.preventDefault();
    const parsed = parseCurl(pasted);
    updateTab({ ...parsed, name: tab.name, panel: parsed.bodyMode !== "none" ? "body" : parsed.headers.length ? "headers" : tab.panel });
    show("Filled in from your cURL command. Press Enter to send.");
  }
  function onUrlKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.ctrlKey && !event.metaKey) { event.preventDefault(); void send(); }
  }

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const box = body.current?.getBoundingClientRect();
      if (!box) return;
      const ratio = store.layout === "side" ? (moveEvent.clientX - box.left) / box.width : (moveEvent.clientY - box.top) / box.height;
      setStore(current => ({ ...current, split: Math.min(.8, Math.max(.2, ratio)) }));
    };
    const stop = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", stop); };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }

  const isSending = sending[tab.id] !== undefined;
  const dirty = savedLocation ? !sameRequest(tab, savedLocation.saved) : false;
  const result = results[tab.id];
  const showResolved = tab.url.includes("{{") && !prepared.urlError;

  return (
    <div className={`lab${store.sidebar ? " with-sidebar" : ""}`} ref={root}>
      {store.sidebar && (
        <Sidebar
          collections={store.collections}
          history={store.history}
          now={now}
          activeSavedId={tab.savedId}
          runResults={runResults}
          runningCollection={runningCollection}
          onHide={hideSidebar}
          onOpenSaved={request => { openSaved(request); if (isNarrow()) hideSidebar(); }}
          onOpenHistory={entry => { addTab(entry.request); if (isNarrow()) hideSidebar(); }}
          onAddCollection={() => setStore(current => ({ ...current, collections: [...current.collections, { id: uid(), name: `Collection ${current.collections.length + 1}`, open: true, requests: [] }] }))}
          onToggleCollection={id => setStore(current => ({ ...current, collections: current.collections.map(collection => (collection.id === id ? { ...collection, open: !collection.open } : collection)) }))}
          onRenameCollection={(id, name) => setStore(current => ({ ...current, collections: current.collections.map(collection => (collection.id === id ? { ...collection, name } : collection)) }))}
          onDeleteCollection={id => { const undo = withUndo("Collection deleted"); setStore(current => ({ ...current, collections: current.collections.filter(collection => collection.id !== id) })); undo(); }}
          onRunCollection={id => void runCollection(id)}
          onStopRun={stopRun}
          onRenameRequest={(collectionId, id, name) => { setRequests(collectionId, requests => requests.map(request => (request.id === id ? { ...request, name } : request))); setStore(current => ({ ...current, tabs: current.tabs.map(item => (item.savedId === id ? { ...item, name } : item)) })); }}
          onDuplicateRequest={(collectionId, id) => setRequests(collectionId, requests => requests.flatMap(request => (request.id === id ? [request, { ...request, id: uid(), name: `${request.name} copy` }] : [request])))}
          onDeleteRequest={(collectionId, id) => { const undo = withUndo("Request deleted"); setRequests(collectionId, requests => requests.filter(request => request.id !== id)); setStore(current => ({ ...current, tabs: current.tabs.map(item => (item.savedId === id ? { ...item, savedId: undefined } : item)) })); undo(); }}
          onClearHistory={() => { const undo = withUndo("History cleared"); setStore(current => ({ ...current, history: [] })); undo(); }}
          onImport={file => void importFile(file)}
          onExport={exportData}
        />
      )}
      <div className="lab-main">
        <div className="lab-topbar">
          <button type="button" className="lab-icon" aria-label={store.sidebar ? "Hide sidebar" : "Show sidebar"} aria-pressed={store.sidebar} title="Sidebar" onClick={() => setStore(current => ({ ...current, sidebar: !current.sidebar }))}><PanelLeft size={15} /></button>
          <div className="lab-tabs" role="tablist" aria-label="Open requests">
            {store.tabs.map(item => {
              const saved = item.savedId ? findSaved(item.savedId) : undefined;
              const changed = saved ? !sameRequest(item, saved) : false;
              return (
                <div key={item.id} className={`lab-tab${item.id === tab.id ? " active" : ""}`}>
                  <button type="button" role="tab" aria-selected={item.id === tab.id} className="lab-tab-open" onClick={() => setStore(current => ({ ...current, activeTab: item.id }))}>
                    {sending[item.id] !== undefined ? <LoaderCircle className="lab-spin" size={11} /> : <b className={`lab-method m-${item.method}`}>{item.method}</b>}
                    <InlineName className="lab-tab-name" label="Request name" value={tabTitle(item)} onRename={name => patchTab(item.id, { name })} />
                    {changed && <i className="lab-dirty" title="Unsaved changes" aria-label="Unsaved changes" />}
                  </button>
                  <button type="button" className="lab-tab-close" aria-label={`Close ${tabTitle(item)}`} title="Close (Alt+W)" onClick={() => closeTab(item.id)}><X size={12} /></button>
                </div>
              );
            })}
          </div>
          <button type="button" className="lab-icon" aria-label="New request" title="New request (Alt+T)" onClick={() => addTab()}><Plus size={14} /></button>
          <label className="lab-env-select">
            <span className="lab-sr">Environment</span>
            <select value={store.activeEnv ?? ""} onChange={event => setStore(current => ({ ...current, activeEnv: event.target.value || null }))}>
              <option value="">No environment</option>
              {store.envs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button type="button" className="lab-icon" aria-label="Manage environments" title="Environments" onClick={() => setDialog({ kind: "env" })}><Settings2 size={15} /></button>
        </div>

        <div className="lab-urlbar">
          <select className={`lab-method-select m-${tab.method}`} aria-label="Method" value={tab.method} onChange={event => updateTab({ method: event.target.value })}>
            {[...new Set([...METHODS, tab.method])].map(method => <option key={method} value={method}>{method}</option>)}
          </select>
          <VarInput ref={urlInput} aria-label="URL" placeholder="Paste a URL or cURL command" className="lab-url" value={tab.url} vars={varNames} onChange={setUrl} onPaste={onUrlPaste} onKeyDown={onUrlKeyDown} />
          <button type="button" className="lab-send" title="Send (Ctrl+Enter)" onClick={() => void send()}>{isSending ? <><Square size={12} /> Cancel</> : <><Send size={13} /> Send</>}</button>
          <button type="button" className="lab-icon" aria-label="Save" title="Save (Ctrl+S)" onClick={saveTab}><Save size={15} />{dirty && <i className="lab-dirty" />}</button>
          <button type="button" className="lab-icon" aria-label="Copy as code" title="Copy as cURL, JavaScript or Python" onClick={() => setDialog({ kind: "code" })}><Code size={15} /></button>
          <button type="button" className="lab-icon lab-layout-toggle" aria-label={store.layout === "side" ? "Stack response below" : "Put response alongside"} title="Change layout" onClick={() => setStore(current => ({ ...current, layout: current.layout === "side" ? "stacked" : "side" }))}>{store.layout === "side" ? <Rows2 size={15} /> : <Columns2 size={15} />}</button>
        </div>
        {(showResolved || prepared.missing.length > 0) && (
          <div className="lab-url-notes">
            {showResolved && <span className="lab-resolved" title={prepared.url}>{prepared.url}</span>}
            {prepared.missing.map(name => <button type="button" key={name} className="lab-missing" onClick={() => setDialog({ kind: "env", focusVar: name })}>{`{{${name}}}`} has no value. Set it</button>)}
          </div>
        )}

        <div className={`lab-split ${store.layout}`} ref={body} style={{ "--split": `${store.split * 100}%` } as React.CSSProperties}>
          <RequestEditor tab={tab} prepared={prepared} vars={varNames} collections={store.collections} savedCollectionId={savedLocation?.collection.id} tokens={tokens} update={updateTab} onParamsChange={setParams} onMoveTo={moveSaved} />
          <div className="lab-divider" role="separator" aria-label="Resize panels" aria-orientation={store.layout === "side" ? "vertical" : "horizontal"} tabIndex={0} aria-valuenow={Math.round(store.split * 100)}
            onPointerDown={startResize}
            onKeyDown={event => {
              const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? .04 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -.04 : 0;
              if (step) { event.preventDefault(); setStore(current => ({ ...current, split: Math.min(.8, Math.max(.2, current.split + step)) })); }
            }} />
          <div className="lab-response-wrap">
            <ResponseView key={tab.id} result={result} sendingSince={sending[tab.id] ?? null} actions={treeActions} onCancel={() => controllers.current[tab.id]?.abort()} onOpenPanel={panel => updateTab({ panel })} onTryExample={() => { const url = EXAMPLE_URL; const next = { ...tab, url, params: paramsFromUrl(url, []) }; updateTab(next); void send(next); }} />
          </div>
        </div>
      </div>

      {notice && (
        <div className="lab-notice" role="status" key={notice.id}>
          <span>{notice.text}</span>
          {notice.undo && <button type="button" onClick={notice.undo}>Undo</button>}
          <button type="button" className="lab-icon" aria-label="Dismiss" onClick={() => setNotice(null)}><X size={12} /></button>
        </div>
      )}
      {dialog?.kind === "code" && <CodeDialog prepared={prepared} copy={copy} close={() => setDialog(null)} />}
      {dialog?.kind === "env" && <EnvDialog envs={store.envs} activeEnv={store.activeEnv} focusVar={dialog.focusVar} copy={copy} onChange={(envs, activeEnv) => setStore(current => ({ ...current, envs, activeEnv }))} close={() => setDialog(null)} />}
      {dialog?.kind === "token" && <TokenDialog key={dialog.token} token={dialog.token} label={dialog.label} copy={copy} close={() => setDialog(null)} />}
    </div>
  );
}
