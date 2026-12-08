"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Check, CircleAlert, KeyRound, LoaderCircle, MessageSquarePlus, Pencil, RotateCcw, Search, Square, Trash2, X } from "lucide-react";
import { ApiError, chat, createConversation, deleteConversation, getConversation, listConversations, listKeys, listModels, saveKey, updateConversation, type Conversation, type KeyStatus, type Message } from "./api";
import { Markdown } from "./markdown";
import { PROVIDERS, providerById, type ProviderId } from "./providers";
import "./assistant.css";

const LAST_CONVERSATION = "assistant-last-conversation";
const LAST_PROVIDER = "assistant-provider";
const LAST_MODELS = "assistant-models";
const DRAFTS = "assistant-drafts";

type Streaming = { text: string; provider: ProviderId; model: string; warning?: string };
type ModelList = string[] | "loading" | { error: string };

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

function readStore<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? (JSON.parse(value) as T) : fallback; } catch { return fallback; }
}
function writeStore(key: string, value: unknown) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

function dayGroup(time: number) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const day = 86_400_000;
  if (time >= start.getTime()) return "Today";
  if (time >= start.getTime() - day) return "Yesterday";
  if (time >= start.getTime() - 7 * day) return "Previous 7 days";
  if (time >= start.getTime() - 30 * day) return "Previous 30 days";
  return "Older";
}

function ProviderMark({ provider, size = 18 }: { provider: ProviderId | null; size?: number }) {
  const info = providerById(provider);
  return <span className={`ai-mark ai-mark-${provider ?? "none"}`} style={{ width: size, height: size, fontSize: size * .55 }} aria-hidden="true">{info?.name.charAt(0) ?? "?"}</span>;
}

export default function Assistant() {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [provider, setProvider] = useState<ProviderId>("anthropic");
  const [modelsByProvider, setModelsByProvider] = useState<Partial<Record<ProviderId, string>>>({});
  const [modelLists, setModelLists] = useState<Partial<Record<ProviderId, ModelList>>>({});
  const [keys, setKeys] = useState<KeyStatus[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<Streaming | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Conversation | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const streamText = useRef("");
  const requestedModels = useRef(new Set<ProviderId>());
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const loadToken = useRef(0);

  const model = modelsByProvider[provider] ?? providerById(provider)!.defaultModel;
  const active = conversations?.find(item => item.id === activeId) ?? null;
  const keyFor = (id: ProviderId) => keys.find(key => key.provider === id);
  const hasKey = !!keyFor(provider)?.source;

  // ── Loading ────────────────────────────────────────────────────────────────
  const openConversation = useCallback(async (id: string | null) => {
    const token = ++loadToken.current;
    abortRef.current?.abort();
    setActiveId(id);
    setError(null);
    setStreaming(null);
    writeStore(LAST_CONVERSATION, id);
    setDraft(id ? readStore<Record<string, string>>(DRAFTS, {})[id] ?? "" : readStore<Record<string, string>>(DRAFTS, {})[""] ?? "");
    stickToBottom.current = true;
    if (!id) { setMessages([]); return; }
    setLoadingChat(true);
    try {
      const result = await getConversation(id);
      if (token !== loadToken.current) return;
      setMessages(result.messages);
      // Resume with the provider and model the conversation last used.
      setProvider(result.conversation.provider);
      setModelsByProvider(current => ({ ...current, [result.conversation.provider]: result.conversation.model }));
    } catch (failure) {
      if (token !== loadToken.current) return;
      if (failure instanceof ApiError && failure.status === 404) { setActiveId(null); setMessages([]); writeStore(LAST_CONVERSATION, null); }
      else setError(errorText(failure));
    } finally {
      if (token === loadToken.current) setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    const restoreChoices = () => {
      setProvider(readStore<ProviderId>(LAST_PROVIDER, "anthropic"));
      setModelsByProvider(readStore(LAST_MODELS, {}));
    };
    listKeys().then(setKeys).catch(() => undefined);
    listConversations()
      .then(list => {
        restoreChoices();
        setConversations(list);
        const last = readStore<string | null>(LAST_CONVERSATION, null);
        if (last && list.some(item => item.id === last)) void openConversation(last);
        else setDraft(readStore<Record<string, string>>(DRAFTS, {})[""] ?? "");
      })
      .catch(failure => { restoreChoices(); setLoadError(errorText(failure)); });
    return () => abortRef.current?.abort();
  }, [openConversation]);

  // Model suggestions come from the provider's own model list.
  useEffect(() => {
    if (!hasKey || modelLists[provider] || requestedModels.current.has(provider)) return;
    requestedModels.current.add(provider);
    listModels(provider)
      .then(models => setModelLists(current => ({ ...current, [provider]: models })))
      .catch(failure => setModelLists(current => ({ ...current, [provider]: { error: errorText(failure) } })));
  }, [provider, hasKey, modelLists]);

  useEffect(() => {
    const box = scrollRef.current;
    if (box && stickToBottom.current) box.scrollTop = box.scrollHeight;
  }, [messages, streaming]);

  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 220)}px`;
  }, [draft]);

  // ── Choosing a provider / model ──────────────────────────────────────────────
  function chooseProvider(next: ProviderId) {
    setProvider(next);
    writeStore(LAST_PROVIDER, next);
    const nextModel = modelsByProvider[next] ?? providerById(next)!.defaultModel;
    if (activeId) {
      void updateConversation(activeId, { provider: next, model: nextModel }).catch(() => undefined);
      setConversations(list => list?.map(item => item.id === activeId ? { ...item, provider: next, model: nextModel } : item) ?? list);
    }
    inputRef.current?.focus();
  }

  function chooseModel(next: string) {
    const updated = { ...modelsByProvider, [provider]: next };
    setModelsByProvider(updated);
    writeStore(LAST_MODELS, updated);
  }

  function commitModel() {
    const clean = model.trim() || providerById(provider)!.defaultModel;
    if (clean !== model) chooseModel(clean);
    if (activeId && active && (active.model !== clean || active.provider !== provider)) {
      void updateConversation(activeId, { provider, model: clean }).catch(() => undefined);
      setConversations(list => list?.map(item => item.id === activeId ? { ...item, provider, model: clean } : item) ?? list);
    }
  }

  function changeDraft(value: string) {
    setDraft(value);
    const drafts = readStore<Record<string, string>>(DRAFTS, {});
    if (value) drafts[activeId ?? ""] = value; else delete drafts[activeId ?? ""];
    writeStore(DRAFTS, drafts);
  }

  // ── Sending ────────────────────────────────────────────────────────────────
  async function run(request: { content?: string; retry?: boolean }) {
    if (streaming) return;
    setError(null);
    if (keys.length && !hasKey) { setError(`Add a ${providerById(provider)!.name} API key to chat with it.`); setSettingsOpen(true); return; }
    const chosenModel = model.trim() || providerById(provider)!.defaultModel;
    const token = loadToken.current; // changes if another chat is opened meanwhile
    const current = () => loadToken.current === token;
    let id = activeId;
    const pendingUser: Message | null = request.content ? { id: `pending-${Date.now()}`, conversationId: id ?? "", role: "user", content: request.content, provider: null, model: null, status: "done", createdAt: Date.now() } : null;
    if (pendingUser) { setMessages(list => [...list, pendingUser]); changeDraft(""); }
    if (request.retry) setMessages(list => list.at(-1)?.role === "assistant" ? list.slice(0, -1) : list);
    stickToBottom.current = true;
    streamText.current = "";
    setStreaming({ text: "", provider, model: chosenModel });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (!id) {
        const created = await createConversation(provider, chosenModel);
        id = created.id;
        if (!current()) return;
        setActiveId(id);
        writeStore(LAST_CONVERSATION, id);
        setConversations(list => [created, ...(list ?? [])]);
        const drafts = readStore<Record<string, string>>(DRAFTS, {}); delete drafts[""]; writeStore(DRAFTS, drafts);
      }
      const conversationId = id;
      await chat(conversationId, { provider, model: chosenModel, ...request }, event => {
        if (!current()) return;
        if (event.type === "start") {
          if (event.user) setMessages(list => list.map(item => item.id === pendingUser?.id ? event.user! : item));
          setConversations(list => {
            const found = list?.find(item => item.id === conversationId);
            return list && found ? [{ ...found, ...event.conversation, updatedAt: Date.now() }, ...list.filter(item => item.id !== conversationId)] : list;
          });
        } else if (event.type === "delta") {
          streamText.current += event.text;
          setStreaming(state => state && { ...state, text: streamText.current });
        } else if (event.type === "warning") {
          setStreaming(state => state && { ...state, warning: event.message });
        } else if (event.type === "done") {
          setMessages(list => [...list, event.message]);
          setStreaming(null);
        }
      }, controller.signal);
    } catch (failure) {
      if (!current()) return;
      setStreaming(null);
      if (isAbort(failure)) {
        // Stopped by the user. The server saves what was written so far; show it
        // straight away, then sync with what was saved.
        if (streamText.current) setMessages(list => [...list, { id: `stopped-${Date.now()}`, conversationId: id ?? "", role: "assistant", content: streamText.current, provider, model: chosenModel, status: "stopped", createdAt: Date.now() }]);
        const stoppedId = id;
        if (stoppedId) setTimeout(() => { if (current()) void getConversation(stoppedId).then(result => { if (current()) setMessages(result.messages); }).catch(() => undefined); }, 1000);
        return;
      }
      if (pendingUser) { setMessages(list => list.filter(item => item.id !== pendingUser.id)); changeDraft(request.content!); }
      setError(errorText(failure));
      if (failure instanceof ApiError && failure.status === 400 && /API key/.test(failure.message)) setSettingsOpen(true);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (current()) inputRef.current?.focus();
    }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const content = draft.trim();
    if (content && !streaming) void run({ content });
  }

  function onComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
    if (event.key === "Escape" && streaming) abortRef.current?.abort();
  }

  // ── Conversation list actions ──────────────────────────────────────────────
  async function rename(id: string, title: string) {
    setRenaming(null);
    const clean = title.trim();
    if (!clean) return;
    setConversations(list => list?.map(item => item.id === id ? { ...item, title: clean } : item) ?? list);
    await updateConversation(id, { title: clean }).catch(failure => setError(errorText(failure)));
  }

  async function remove(conversation: Conversation) {
    setConfirmDelete(null);
    try {
      await deleteConversation(conversation.id);
      setConversations(list => list?.filter(item => item.id !== conversation.id) ?? list);
      const drafts = readStore<Record<string, string>>(DRAFTS, {}); delete drafts[conversation.id]; writeStore(DRAFTS, drafts);
      if (conversation.id === activeId) void openConversation(null);
    } catch (failure) { setError(errorText(failure)); }
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (conversations ?? []).filter(item => !term || item.title.toLowerCase().includes(term));
  }, [conversations, query]);
  const groups = useMemo(() => {
    const map = new Map<string, Conversation[]>();
    for (const item of filtered) { const group = dayGroup(item.updatedAt); map.set(group, [...(map.get(group) ?? []), item]); }
    return [...map];
  }, [filtered]);

  const modelList: ModelList | undefined = modelLists[provider] ?? (hasKey ? "loading" : undefined);
  const last = messages.at(-1);
  const canRetry = !streaming && !!activeId && !!last && (last.role === "user" || last.status !== "done");
  const providerInfo = providerById(provider)!;

  return (
    <div className="ai">
      <aside className="ai-sidebar">
        <button type="button" className="ai-new" onClick={() => void openConversation(null)}><MessageSquarePlus size={15} />New chat</button>
        <label className="ai-search"><Search size={13} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search chats" aria-label="Search chats" spellCheck={false} /></label>
        <nav aria-label="Conversations">
          {!conversations && !loadError && <p className="ai-side-note"><LoaderCircle size={14} className="ai-spin" /> Loading…</p>}
          {loadError && <p className="ai-side-note error">{loadError}</p>}
          {conversations && !filtered.length && <p className="ai-side-note">{query ? "No chats match." : "Your chats will appear here."}</p>}
          {groups.map(([group, items]) => (
            <section key={group}>
              <h3>{group}</h3>
              {items.map(item => (
                <div key={item.id} className={`ai-conv${item.id === activeId ? " active" : ""}`}>
                  {renaming?.id === item.id ? (
                    <form className="ai-rename" onSubmit={event => { event.preventDefault(); void rename(item.id, renaming.title); }}>
                      <input autoFocus value={renaming.title} onChange={event => setRenaming({ id: item.id, title: event.target.value })} onBlur={() => void rename(item.id, renaming.title)} onKeyDown={event => { if (event.key === "Escape") setRenaming(null); }} aria-label="Chat title" />
                    </form>
                  ) : (
                    <>
                      <button type="button" className="ai-conv-open" onClick={() => void openConversation(item.id)} title={`${item.title} — ${providerById(item.provider)?.name} · ${item.model}`}>
                        <ProviderMark provider={item.provider} size={16} />
                        <span>{item.title}</span>
                      </button>
                      <span className="ai-conv-actions">
                        <button type="button" className="ai-icon" onClick={() => setRenaming({ id: item.id, title: item.title })} aria-label={`Rename ${item.title}`}><Pencil size={12} /></button>
                        <button type="button" className="ai-icon" onClick={() => setConfirmDelete(item)} aria-label={`Delete ${item.title}`}><Trash2 size={12} /></button>
                      </span>
                    </>
                  )}
                </div>
              ))}
            </section>
          ))}
        </nav>
        <button type="button" className="ai-settings-button" onClick={() => setSettingsOpen(true)}>
          <KeyRound size={14} />API keys
          <span className="ai-key-dots">{PROVIDERS.map(item => <i key={item.id} className={keyFor(item.id)?.source ? "on" : ""} title={`${item.name}: ${keyFor(item.id)?.source ? "ready" : "no key"}`} />)}</span>
        </button>
      </aside>

      <main className="ai-main">
        <header className="ai-toolbar">
          <h1 title={active?.title}>{active?.title ?? "New chat"}</h1>
          <div className="ai-providers" role="radiogroup" aria-label="AI provider">
            {PROVIDERS.map(item => (
              <button key={item.id} type="button" role="radio" aria-checked={provider === item.id} className={provider === item.id ? "on" : ""} onClick={() => chooseProvider(item.id)} disabled={!!streaming} title={`${item.name} by ${item.company}`}>
                <ProviderMark provider={item.id} size={16} />{item.name}
              </button>
            ))}
          </div>
          <label className="ai-model" title="Model">
            <input list={`ai-models-${provider}`} value={model} onChange={event => chooseModel(event.target.value)} onBlur={commitModel} onKeyDown={event => { if (event.key === "Enter") { event.currentTarget.blur(); } }} disabled={!!streaming} aria-label={`${providerInfo.name} model`} spellCheck={false} />
            {modelList === "loading" && <LoaderCircle size={12} className="ai-spin" />}
            <datalist id={`ai-models-${provider}`}>{Array.isArray(modelList) && modelList.map(id => <option key={id} value={id} />)}</datalist>
          </label>
        </header>

        <div className="ai-scroll" ref={scrollRef} onScroll={event => { const box = event.currentTarget; stickToBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }}>
          {loadingChat ? <div className="ai-empty"><LoaderCircle size={20} className="ai-spin" /></div>
            : !messages.length && !streaming ? (
              <div className="ai-empty">
                <ProviderMark provider={provider} size={44} />
                <h2>Chat with {providerInfo.name}</h2>
                <p>Switch between ChatGPT, Claude and Grok at any point. Whichever you pick sees the whole conversation, so you can pick up where you left off.</p>
                {!hasKey && <button type="button" className="ai-button primary" onClick={() => setSettingsOpen(true)}><KeyRound size={14} />Add a {providerInfo.name} API key</button>}
              </div>
            ) : (
              <div className="ai-thread">
                {messages.map((message, index) => <MessageView key={message.id} message={message} previous={messages.slice(0, index).reverse().find(item => item.role === "assistant" && item.status !== "error")} />)}
                {streaming && (
                  <MessageView
                    message={{ id: "streaming", conversationId: "", role: "assistant", content: streaming.text, provider: streaming.provider, model: streaming.model, status: "done", createdAt: 0 }}
                    previous={[...messages].reverse().find(item => item.role === "assistant" && item.status !== "error")}
                    streaming
                    warning={streaming.warning}
                  />
                )}
              </div>
            )}
        </div>

        <form className="ai-composer" onSubmit={submit}>
          {error && <div className="ai-error" role="alert"><CircleAlert size={14} /><span>{error}</span><button type="button" className="ai-icon" onClick={() => setError(null)} aria-label="Dismiss"><X size={13} /></button></div>}
          {canRetry && (
            <button type="button" className="ai-retry" onClick={() => void run({ retry: true })}>
              <RotateCcw size={13} />{last?.role === "user" ? "Get a reply" : "Try again"} with {providerInfo.name}
            </button>
          )}
          <div className="ai-input">
            <textarea ref={inputRef} rows={1} value={draft} onChange={event => changeDraft(event.target.value)} onKeyDown={onComposerKey} placeholder={messages.length ? `Continue with ${providerInfo.name}…` : `Message ${providerInfo.name}…`} aria-label="Message" />
            {streaming
              ? <button type="button" className="ai-send stop" onClick={() => abortRef.current?.abort()} aria-label="Stop"><Square size={12} fill="currentColor" /></button>
              : <button type="submit" className="ai-send" disabled={!draft.trim()} aria-label="Send"><ArrowUp size={16} /></button>}
          </div>
          <small className="ai-hint">Enter to send · Shift+Enter for a new line · {providerInfo.name} sees the whole conversation, including replies from other assistants</small>
        </form>
      </main>

      {settingsOpen && <KeySettings keys={keys} onChange={updated => { setKeys(updated); setModelLists({}); requestedModels.current.clear(); }} onClose={() => { setSettingsOpen(false); inputRef.current?.focus(); }} />}
      {confirmDelete && (
        <div className="ai-dialog-backdrop" onMouseDown={() => setConfirmDelete(null)}>
          <div className="ai-dialog" role="alertdialog" aria-label="Delete chat" onMouseDown={event => event.stopPropagation()}>
            <h2>Delete “{confirmDelete.title}”?</h2>
            <p>The whole conversation is removed. This can&apos;t be undone.</p>
            <div className="ai-dialog-actions">
              <button type="button" className="ai-button" onClick={() => setConfirmDelete(null)} autoFocus>Cancel</button>
              <button type="button" className="ai-button danger" onClick={() => void remove(confirmDelete)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MessageView({ message, previous, streaming, warning }: { message: Message; previous?: Message; streaming?: boolean; warning?: string }) {
  if (message.role === "user") return <div className="ai-msg user"><div className="ai-bubble">{message.content}</div></div>;
  const info = providerById(message.provider);
  const switched = previous && previous.provider !== message.provider;
  return (
    <>
      {switched && <div className="ai-switch"><span>Continued with {info?.name ?? "another assistant"}</span></div>}
      <div className={`ai-msg assistant${message.status === "error" ? " failed" : ""}`}>
        <div className="ai-msg-head">
          <ProviderMark provider={message.provider} size={18} />
          <strong>{info?.name ?? "Assistant"}</strong>
          <small>{message.model}</small>
          {message.status === "stopped" && <small className="ai-tag">stopped</small>}
        </div>
        {message.status === "error"
          ? <p className="ai-failed"><CircleAlert size={14} />{message.content}</p>
          : message.content ? <Markdown text={message.content} /> : streaming ? <div className="ai-typing"><span /><span /><span /></div> : null}
        {streaming && message.content && <span className="ai-caret" aria-hidden="true" />}
        {warning && <p className="ai-failed"><CircleAlert size={14} />{warning}</p>}
      </div>
    </>
  );
}

function KeySettings({ keys, onChange, onClose }: { keys: KeyStatus[]; onChange: (keys: KeyStatus[]) => void; onClose: () => void }) {
  const [values, setValues] = useState<Partial<Record<ProviderId, string>>>({});
  const [busy, setBusy] = useState<ProviderId | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ProviderId, string>>>({});
  const [saved, setSaved] = useState<ProviderId | null>(null);

  async function save(provider: ProviderId, apiKey: string | null) {
    setBusy(provider);
    setErrors(current => ({ ...current, [provider]: undefined }));
    try {
      onChange(await saveKey(provider, apiKey));
      setValues(current => ({ ...current, [provider]: "" }));
      setSaved(provider);
      setTimeout(() => setSaved(current => current === provider ? null : current), 1600);
    } catch (failure) {
      setErrors(current => ({ ...current, [provider]: errorText(failure) }));
    } finally { setBusy(null); }
  }

  return (
    <div className="ai-dialog-backdrop" onMouseDown={onClose} onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
      <div className="ai-dialog ai-keys" role="dialog" aria-label="API keys" onMouseDown={event => event.stopPropagation()}>
        <div className="ai-dialog-title"><h2>API keys</h2><button type="button" className="ai-icon" onClick={onClose} aria-label="Close"><X size={14} /></button></div>
        <p>Keys are kept on this workspace&apos;s server and used only to call each provider. They&apos;re never shown again after you save them.</p>
        {PROVIDERS.map(item => {
          const status = keys.find(key => key.provider === item.id);
          const value = values[item.id] ?? "";
          return (
            <form key={item.id} className="ai-key-row" onSubmit={event => { event.preventDefault(); if (value.trim()) void save(item.id, value); }}>
              <div className="ai-key-label">
                <ProviderMark provider={item.id} size={22} />
                <div><strong>{item.name}</strong><small>{item.company} · <a href={item.keyUrl} target="_blank" rel="noreferrer noopener">Get a key</a></small></div>
                <span className={`ai-key-state${status?.source ? " on" : ""}`}>
                  {saved === item.id ? <><Check size={12} />Saved</> : status?.source === "saved" ? `Saved ${status.hint}` : status?.source === "server" ? "From server" : "Not set"}
                </span>
              </div>
              <div className="ai-key-input">
                <input type="password" value={value} onChange={event => setValues(current => ({ ...current, [item.id]: event.target.value }))} placeholder={status?.source === "saved" ? "Enter a new key to replace it" : item.keyHint} aria-label={`${item.name} API key`} autoComplete="off" spellCheck={false} />
                <button type="submit" className="ai-button primary" disabled={!value.trim() || busy === item.id}>{busy === item.id ? <LoaderCircle size={13} className="ai-spin" /> : "Save"}</button>
                {status?.source === "saved" && <button type="button" className="ai-button danger" disabled={busy === item.id} onClick={() => void save(item.id, null)}>Remove</button>}
              </div>
              {errors[item.id] && <small className="ai-key-error">{errors[item.id]}</small>}
            </form>
          );
        })}
      </div>
    </div>
  );
}
