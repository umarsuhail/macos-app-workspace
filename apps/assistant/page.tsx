"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Check, CircleAlert, Copy, Download, FileText, KeyRound, LoaderCircle, MessageSquarePlus, Paperclip, Pencil, RotateCcw, Search, Square, Trash2, X } from "lucide-react";
import { ApiError, attachmentUrl, chat, createConversation, deleteConversation, getConversation, listConversations, listKeys, listModels, saveKey, updateConversation, type Conversation, type KeyStatus, type Message } from "./api";
import { readFiles, type Pending } from "./files";
import { Markdown } from "./markdown";
import { conversationMarkdown } from "./payload";
import { PROVIDERS, providerById, type ProviderId } from "./providers";
import "./assistant.css";

const LAST_CONVERSATION = "assistant-last-conversation";
const LAST_PROVIDER = "assistant-provider";
const LAST_MODELS = "assistant-models";
const DRAFTS = "assistant-drafts";
const INSTRUCTIONS = "assistant-instructions";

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
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [instructions, setInstructions] = useState("");
  const [searchResults, setSearchResults] = useState<Conversation[] | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // Local previews of images while their message is on its way, by attachment id.
  const [previews, setPreviews] = useState<Record<string, string>>({});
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
      setInstructions(readStore<string>(INSTRUCTIONS, ""));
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

  // Searching looks inside every message on the server, a moment after typing stops.
  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    let live = true;
    const timer = setTimeout(() => { listConversations(term).then(found => { if (live) setSearchResults(found); }).catch(() => undefined); }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query, conversations]);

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
  async function run(request: { content?: string; retry?: boolean; edit?: string }) {
    if (streaming) return;
    setError(null);
    if (keys.length && !hasKey) { setError(`Add a ${providerById(provider)!.name} API key to chat with it.`); setSettingsOpen(true); return; }
    const chosenModel = model.trim() || providerById(provider)!.defaultModel;
    const token = loadToken.current; // changes if another chat is opened meanwhile
    const current = () => loadToken.current === token;
    let id = activeId;
    const files = request.retry || request.edit ? [] : pending;
    const pendingUser: Message | null = !request.retry && !request.edit && (request.content || files.length)
      ? { id: `pending-${Date.now()}`, conversationId: id ?? "", role: "user", content: request.content ?? "", provider: null, model: null, status: "done", createdAt: Date.now(), attachments: files.map(file => ({ id: file.id, name: file.name, kind: file.kind, contentType: "", size: file.size })) }
      : null;
    if (files.some(file => file.preview)) setPreviews(current => ({ ...current, ...Object.fromEntries(files.filter(file => file.preview).map(file => [file.id, file.preview!])) }));
    if (pendingUser) { setMessages(list => [...list, pendingUser]); changeDraft(""); setPending([]); }
    if (request.edit) {
      const editedId = request.edit;
      setMessages(list => { const at = list.findIndex(item => item.id === editedId); return at < 0 ? list : [...list.slice(0, at), { ...list[at], content: request.content ?? "" }]; });
      setEditing(null);
    }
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
      const extra = { ...(files.length ? { attachments: files.map(({ kind, name, data }) => ({ kind, name, data })) } : {}), ...(instructions.trim() ? { instructions } : {}) };
      await chat(conversationId, { provider, model: chosenModel, ...request, ...extra }, event => {
        if (!current()) return;
        if (event.type === "start") {
          if (event.user) {
            setMessages(list => list.map(item => item.id === pendingUser?.id || item.id === event.user!.id ? event.user! : item));
            if (files.some(file => file.preview)) {
              setPreviews(current => { const next = { ...current }; for (const file of files) delete next[file.id]; return next; });
              setTimeout(() => { for (const file of files) if (file.preview) URL.revokeObjectURL(file.preview); }, 1000);
            }
          }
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
      if (pendingUser) { setMessages(list => list.filter(item => item.id !== pendingUser.id)); changeDraft(request.content ?? ""); setPending(files); }
      if (request.edit && id) { const editedChat = id; void getConversation(editedChat).then(result => { if (current()) setMessages(result.messages); }).catch(() => undefined); }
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
    if ((content || pending.length) && !streaming) void run({ content });
  }

  async function addFiles(files: File[]) {
    if (!files.length) return;
    const { added, problems } = await readFiles(files, pending.length);
    if (added.length) setPending(list => [...list, ...added]);
    setError(problems.length ? problems.join(" ") : null);
    inputRef.current?.focus();
  }
  function removePending(id: string) {
    setPending(list => { const gone = list.find(item => item.id === id); if (gone?.preview) URL.revokeObjectURL(gone.preview); return list.filter(item => item.id !== id); });
  }

  function saveEdit() {
    if (!editing || streaming) return;
    const message = messages.find(item => item.id === editing.id);
    const text = editing.text.trim();
    if (!message || (!text && !message.attachments?.length)) return;
    void run({ content: text, edit: editing.id });
  }

  function saveInstructions(value: string) {
    setInstructions(value);
    writeStore(INSTRUCTIONS, value.trim() ? value : null);
  }

  function exportChat() {
    const markdown = conversationMarkdown(active?.title ?? "Chat", messages.map(item => ({ ...item, attachments: item.attachments ?? [] })));
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(active?.title ?? "chat").replace(/[\\/:*?"<>|]+/g, " ").trim() || "chat"}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const searching = !!query.trim();
  const filtered = useMemo(() => {
    if (!searching) return conversations ?? [];
    // Titles match at once; the server's answer adds chats that match inside a message.
    const term = query.trim().toLowerCase();
    return searchResults ?? (conversations ?? []).filter(item => item.title.toLowerCase().includes(term));
  }, [conversations, query, searchResults, searching]);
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
        <label className="ai-search"><Search size={13} /><input value={query} onChange={event => { setQuery(event.target.value); setSearchResults(null); }} placeholder="Search chats and messages" aria-label="Search chats and messages" spellCheck={false} /></label>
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
                        <span>{item.title}{searching && item.match && <small className="ai-match">{item.match}</small>}</span>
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
          <KeyRound size={14} />Settings and keys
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
          {messages.length > 0 && <button type="button" className="ai-icon" onClick={exportChat} aria-label="Export chat as Markdown" title="Export as Markdown"><Download size={14} /></button>}
        </header>

        <div className="ai-scroll" ref={scrollRef}
          onDragOver={event => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDragging(true); } }}
          onDragLeave={event => { if (event.currentTarget === event.target) setDragging(false); }}
          onDrop={event => { event.preventDefault(); setDragging(false); void addFiles([...event.dataTransfer.files]); }} onScroll={event => { const box = event.currentTarget; stickToBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }}>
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
                {messages.map((message, index) => (
                  <MessageView key={message.id} message={message} previous={messages.slice(0, index).reverse().find(item => item.role === "assistant" && item.status !== "error")}
                    previews={previews}
                    editing={editing?.id === message.id ? editing.text : undefined}
                    canEdit={!streaming && !message.id.startsWith("pending-") && !message.id.startsWith("stopped-")}
                    onEdit={() => setEditing({ id: message.id, text: message.content })}
                    onEditChange={text => setEditing(current => current && { ...current, text })}
                    onEditSave={saveEdit}
                    onEditCancel={() => setEditing(null)} />
                ))}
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
          {dragging && <div className="ai-drop" aria-hidden="true">Drop images or text files to attach them</div>}
          {pending.length > 0 && (
            <ul className="ai-pending" aria-label="Attached to this message">
              {pending.map(file => (
                <li key={file.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file */}
                  {file.preview ? <img src={file.preview} alt="" /> : <FileText size={15} />}
                  <span title={file.name}>{file.name}</span>
                  <button type="button" className="ai-icon" onClick={() => removePending(file.id)} aria-label={`Remove ${file.name}`}><X size={12} /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="ai-input">
            <button type="button" className="ai-attach" onClick={() => fileInput.current?.click()} aria-label="Attach images or text files" title="Attach images or text files"><Paperclip size={15} /></button>
            <input ref={fileInput} type="file" multiple hidden onChange={event => { void addFiles([...(event.target.files ?? [])]); event.target.value = ""; }} />
            <textarea ref={inputRef} rows={1} value={draft} onChange={event => changeDraft(event.target.value)} onKeyDown={onComposerKey}
              onPaste={event => { const files = [...event.clipboardData.files]; if (files.length) { event.preventDefault(); void addFiles(files); } }} placeholder={messages.length ? `Continue with ${providerInfo.name}…` : `Message ${providerInfo.name}…`} aria-label="Message" />
            {streaming
              ? <button type="button" className="ai-send stop" onClick={() => abortRef.current?.abort()} aria-label="Stop"><Square size={12} fill="currentColor" /></button>
              : <button type="submit" className="ai-send" disabled={!draft.trim() && !pending.length} aria-label="Send"><ArrowUp size={16} /></button>}
          </div>
          <small className="ai-hint">Enter to send · Shift+Enter for a new line · Paste or drop images and files · {providerInfo.name} sees the whole conversation, including replies from other assistants</small>
        </form>
      </main>

      {settingsOpen && <KeySettings instructions={instructions} onInstructions={saveInstructions} keys={keys} onChange={updated => { setKeys(updated); setModelLists({}); requestedModels.current.clear(); }} onClose={() => { setSettingsOpen(false); inputRef.current?.focus(); }} />}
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

type EditProps = { previews?: Record<string, string>; editing?: string; canEdit?: boolean; onEdit?: () => void; onEditChange?: (text: string) => void; onEditSave?: () => void; onEditCancel?: () => void };

function Attachments({ message, previews }: { message: Message; previews?: Record<string, string> }) {
  if (!message.attachments?.length) return null;
  return (
    <div className="ai-attachments">
      {message.attachments.map(item => {
        const local = previews?.[item.id];
        const saved = !message.id.startsWith("pending-");
        return item.kind === "image"
          ? <a key={item.id} href={saved ? attachmentUrl(item.id) : local} target="_blank" rel="noreferrer" className="ai-thumb" title={item.name}>
            {/* eslint-disable-next-line @next/next/no-img-element -- an attachment from the workspace's own storage */}
            <img src={saved ? attachmentUrl(item.id) : local} alt={item.name} />
          </a>
          : <a key={item.id} href={saved ? attachmentUrl(item.id, true) : undefined} className="ai-file" title={`Download ${item.name}`}><FileText size={14} /><span>{item.name}</span></a>;
      })}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="ai-icon" aria-label="Copy reply" title="Copy reply" onClick={() => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

function MessageView({ message, previous, streaming, warning, previews, editing, canEdit, onEdit, onEditChange, onEditSave, onEditCancel }: { message: Message; previous?: Message; streaming?: boolean; warning?: string } & EditProps) {
  if (message.role === "user") {
    if (editing !== undefined) {
      return (
        <div className="ai-msg user editing">
          <textarea className="ai-edit" autoFocus value={editing} aria-label="Edit message" onChange={event => onEditChange?.(event.target.value)}
            onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); onEditSave?.(); } if (event.key === "Escape") onEditCancel?.(); }} />
          <div className="ai-edit-actions">
            <small>Replies after this message are replaced.</small>
            <button type="button" className="ai-button" onClick={onEditCancel}>Cancel</button>
            <button type="button" className="ai-button primary" onClick={onEditSave}>Send</button>
          </div>
        </div>
      );
    }
    return (
      <div className="ai-msg user">
        <Attachments message={message} previews={previews} />
        {message.content && <div className="ai-bubble">{message.content}</div>}
        {canEdit && <button type="button" className="ai-icon ai-edit-button" onClick={onEdit} aria-label="Edit and resend" title="Edit and resend"><Pencil size={12} /></button>}
      </div>
    );
  }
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
          {!streaming && message.status !== "error" && message.content && <span className="ai-msg-tools"><CopyButton text={message.content} /></span>}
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

function KeySettings({ keys, instructions, onInstructions, onChange, onClose }: { keys: KeyStatus[]; instructions: string; onInstructions: (value: string) => void; onChange: (keys: KeyStatus[]) => void; onClose: () => void }) {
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
        <div className="ai-dialog-title"><h2>Settings</h2><button type="button" className="ai-icon" onClick={onClose} aria-label="Close"><X size={14} /></button></div>
        <label className="ai-instructions">
          <strong>Custom instructions</strong>
          <small>Every provider gets these with each message, such as how you like answers written or what to know about you. They&apos;re kept in this browser.</small>
          <textarea value={instructions} maxLength={8000} rows={4} placeholder="For example: I'm a frontend engineer. Keep answers short and show TypeScript examples." onChange={event => onInstructions(event.target.value)} />
        </label>
        <h3 className="ai-section-title">API keys</h3>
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
