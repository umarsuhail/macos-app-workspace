"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, CircleCheck, CircleX, Copy, Download, FolderPlus, LoaderCircle, Play, Search, Square, Trash2, Upload, X } from "lucide-react";
import { formatMs, type Collection, type HistoryEntry, type Saved } from "./model";

export type RunResult = { state: "running" | "pass" | "fail"; detail: string };

const ago = (at: number, now: number) => {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
};

const requestLabel = (request: { name: string; url: string }) => request.name || request.url || "Untitled";

export function InlineName({ value, label, className, onRename }: { value: string; label: string; className?: string; onRename: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  if (!editing) return <span className={className} title="Double-click to rename" onDoubleClick={event => { event.stopPropagation(); setEditing(true); }}>{value}</span>;
  const finish = (name: string) => { setEditing(false); if (name.trim()) onRename(name.trim()); };
  return (
    <input className="lab-inline-name" aria-label={label} defaultValue={value} autoFocus onFocus={event => event.target.select()} onClick={event => event.stopPropagation()}
      onBlur={event => finish(event.target.value)}
      onKeyDown={event => { event.stopPropagation(); if (event.key === "Enter") finish(event.currentTarget.value); if (event.key === "Escape") setEditing(false); }} />
  );
}

type SidebarProps = {
  collections: Collection[];
  history: HistoryEntry[];
  now: number;
  activeSavedId?: string;
  runResults: Record<string, RunResult>;
  runningCollection: string | null;
  onHide: () => void;
  onOpenSaved: (request: Saved) => void;
  onOpenHistory: (entry: HistoryEntry) => void;
  onAddCollection: () => void;
  onToggleCollection: (id: string) => void;
  onRenameCollection: (id: string, name: string) => void;
  onDeleteCollection: (id: string) => void;
  onRunCollection: (id: string) => void;
  onStopRun: () => void;
  onRenameRequest: (collectionId: string, id: string, name: string) => void;
  onDuplicateRequest: (collectionId: string, id: string) => void;
  onDeleteRequest: (collectionId: string, id: string) => void;
  onClearHistory: () => void;
  onImport: (file: File) => void;
  onExport: () => void;
};

export function Sidebar(props: SidebarProps) {
  const { collections, history, now, activeSavedId, runResults, runningCollection } = props;
  const [section, setSection] = useState<"saved" | "history">("saved");
  const [query, setQuery] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const matches = (request: { name: string; url: string; method: string }) => !needle || `${request.method} ${request.name} ${request.url}`.toLowerCase().includes(needle);
  const shownHistory = history.filter(entry => matches(entry.request));

  return (
    <aside className="lab-sidebar">
      <div className="lab-side-top">
        <div className="lab-segment wide" role="group" aria-label="Sidebar section">
          <button type="button" className={section === "saved" ? "active" : ""} aria-pressed={section === "saved"} onClick={() => setSection("saved")}>Saved</button>
          <button type="button" className={section === "history" ? "active" : ""} aria-pressed={section === "history"} onClick={() => setSection("history")}>History</button>
        </div>
        <button type="button" className="lab-icon lab-side-close" aria-label="Close sidebar" onClick={props.onHide}><X size={14} /></button>
      </div>
      <label className="lab-search"><Search size={13} /><input aria-label={`Search ${section}`} placeholder={`Search ${section}`} value={query} onChange={event => setQuery(event.target.value)} /></label>

      {section === "saved" ? (
        <>
          <div className="lab-side-list">
            {!collections.length && <p className="lab-muted lab-side-empty">Press <kbd>Ctrl</kbd> <kbd>S</kbd> to save a request here, or import a Postman collection, an OpenAPI file or a HAR capture below.</p>}
            {collections.map(collection => {
              const shown = collection.requests.filter(matches);
              if (needle && !shown.length) return null;
              const open = collection.open || !!needle;
              const running = runningCollection === collection.id;
              return (
                <div className="lab-collection" key={collection.id}>
                  <div className="lab-collection-head">
                    <button type="button" className="lab-icon" aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${collection.name}`} onClick={() => props.onToggleCollection(collection.id)}>{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button>
                    <InlineName className="lab-collection-name" label="Collection name" value={collection.name} onRename={name => props.onRenameCollection(collection.id, name)} />
                    <span className="lab-row-actions">
                      {running
                        ? <button type="button" className="lab-icon" aria-label="Stop the run" title="Stop" onClick={props.onStopRun}><Square size={12} /></button>
                        : <button type="button" className="lab-icon" aria-label={`Run all in ${collection.name}`} title="Run every request and its checks" disabled={!collection.requests.length || !!runningCollection} onClick={() => props.onRunCollection(collection.id)}><Play size={12} /></button>}
                      <button type="button" className="lab-icon" aria-label={`Delete ${collection.name}`} title="Delete collection" onClick={() => props.onDeleteCollection(collection.id)}><Trash2 size={12} /></button>
                    </span>
                  </div>
                  {open && shown.map(request => {
                    const run = runResults[request.id];
                    return (
                      <div key={request.id} className={`lab-side-item${activeSavedId === request.id ? " active" : ""}`}>
                        <button type="button" className="lab-side-open" onClick={() => props.onOpenSaved(request)}>
                          <b className={`lab-method m-${request.method}`}>{request.method}</b>
                          <InlineName className="lab-side-name" label="Request name" value={requestLabel(request)} onRename={name => props.onRenameRequest(collection.id, request.id, name)} />
                          {run && <span className={`lab-run ${run.state}`} title={run.detail} aria-label={run.detail}>{run.state === "running" ? <LoaderCircle className="lab-spin" size={12} /> : run.state === "pass" ? <CircleCheck size={12} /> : <CircleX size={12} />}</span>}
                        </button>
                        <span className="lab-row-actions">
                          <button type="button" className="lab-icon" aria-label={`Duplicate ${requestLabel(request)}`} title="Duplicate" onClick={() => props.onDuplicateRequest(collection.id, request.id)}><Copy size={12} /></button>
                          <button type="button" className="lab-icon" aria-label={`Delete ${requestLabel(request)}`} title="Delete" onClick={() => props.onDeleteRequest(collection.id, request.id)}><Trash2 size={12} /></button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="lab-side-foot">
            <button type="button" className="lab-link" onClick={props.onAddCollection}><FolderPlus size={13} /> New</button>
            <button type="button" className="lab-link" title="Import a Postman collection or environment, an OpenAPI or Swagger file (JSON), a HAR file from the browser, or an API Lab export" onClick={() => fileInput.current?.click()}><Upload size={13} /> Import</button>
            <button type="button" className="lab-link" title="Export collections and environments, including any secrets in them" onClick={props.onExport}><Download size={13} /> Export</button>
            <input ref={fileInput} hidden type="file" accept=".json,.har,application/json" onChange={event => { const file = event.target.files?.[0]; if (file) props.onImport(file); event.target.value = ""; }} />
          </div>
        </>
      ) : (
        <>
          <div className="lab-side-list">
            {!shownHistory.length && <p className="lab-muted lab-side-empty">{needle ? "No matches." : "Every request you send is kept here automatically."}</p>}
            {shownHistory.map(entry => (
              <div className="lab-side-item" key={entry.id}>
                <button type="button" className="lab-side-open" onClick={() => props.onOpenHistory(entry)} title={entry.request.url}>
                  <b className={`lab-method m-${entry.request.method}`}>{entry.request.method}</b>
                  <span className="lab-side-name">{requestLabel(entry.request)}</span>
                  <small className={entry.status ? `lab-side-status s${String(entry.status)[0]}` : "lab-side-status s5"} title={entry.ms !== null ? formatMs(entry.ms) : "Failed"}>{entry.status ?? "ERR"}</small>
                  <small className="lab-muted">{ago(entry.at, now)}</small>
                </button>
              </div>
            ))}
          </div>
          {history.length > 0 && <div className="lab-side-foot"><button type="button" className="lab-link" onClick={props.onClearHistory}><Trash2 size={13} /> Clear history</button></div>}
        </>
      )}
    </aside>
  );
}
