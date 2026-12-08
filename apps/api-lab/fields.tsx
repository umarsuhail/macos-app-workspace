"use client";

import { useImperativeHandle, useRef, useState, type ClipboardEvent, type ComponentProps, type KeyboardEvent } from "react";
import { KeyRound, X } from "lucide-react";
import { BUILT_IN_NAMES, kv, uid, type KV } from "./model";
import { pickedFiles } from "./send";
import type { TokenFinder } from "./token";

// Shown next to any value that holds a JWT; opens it decoded.
export function TokenChip({ value, label, tokens }: { value: string; label: string; tokens?: TokenFinder | null }) {
  const token = tokens?.find(value);
  if (!tokens || !token) return null;
  const encrypted = token.split(".").length === 5;
  return (
    <button type="button" className="lab-token-chip" title={encrypted ? "Encrypted token: show what can be read" : "Decode this token"} aria-label={`Decode the token in ${label}`} onClick={() => tokens.open(token, label)}>
      <KeyRound size={10} />{encrypted ? "JWE" : "JWT"}
    </button>
  );
}

type VarInputProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  vars: string[];
};

// A text input that offers variable names as soon as you type {{
export function VarInput({ value, onChange, vars, onKeyDown, onBlur, ref, ...props }: VarInputProps) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current as HTMLInputElement);
  const [menu, setMenu] = useState<{ items: string[]; index: number; start: number } | null>(null);

  function refresh(next: string, caret: number) {
    const match = /\{\{\s*([\w.$-]*)$/.exec(next.slice(0, caret));
    if (!match) { setMenu(null); return; }
    const query = match[1].toLowerCase();
    const items = [...vars, ...BUILT_IN_NAMES].filter(name => name.toLowerCase().includes(query)).slice(0, 8);
    setMenu(items.length ? { items, index: 0, start: match.index } : null);
  }

  function pick(name: string) {
    if (!menu) return;
    const caret = input.current?.selectionStart ?? value.length;
    const before = `${value.slice(0, menu.start)}{{${name}}}`;
    onChange(before + value.slice(caret).replace(/^\s*\}\}/, ""));
    setMenu(null);
    requestAnimationFrame(() => input.current?.setSelectionRange(before.length, before.length));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (menu) {
      const size = menu.items.length;
      if (event.key === "ArrowDown") { event.preventDefault(); setMenu({ ...menu, index: (menu.index + 1) % size }); return; }
      if (event.key === "ArrowUp") { event.preventDefault(); setMenu({ ...menu, index: (menu.index - 1 + size) % size }); return; }
      if (event.key === "Enter" || event.key === "Tab") { event.preventDefault(); event.stopPropagation(); pick(menu.items[menu.index]); return; }
      if (event.key === "Escape") { event.stopPropagation(); setMenu(null); return; }
    }
    onKeyDown?.(event);
  }

  return (
    <span className="lab-var-input">
      <input
        {...props}
        ref={input}
        value={value}
        spellCheck={false}
        autoComplete="off"
        onChange={event => { onChange(event.target.value); refresh(event.target.value, event.target.selectionStart ?? event.target.value.length); }}
        onKeyDown={handleKeyDown}
        onBlur={event => { setMenu(null); onBlur?.(event); }}
      />
      {menu && (
        <span className="lab-suggest" role="listbox" aria-label="Variables">
          {menu.items.map((name, index) => (
            <button key={name} type="button" role="option" aria-selected={index === menu.index} className={index === menu.index ? "active" : ""} onMouseDown={event => { event.preventDefault(); pick(name); }}>{name}</button>
          ))}
        </span>
      )}
    </span>
  );
}

type KVTableProps = {
  rows: KV[];
  onChange: (rows: KV[]) => void;
  vars: string[];
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  keyList?: string;
  allowFiles?: boolean;
  label: string;
  tokens?: TokenFinder | null;
};

// Pasting "Name: value" lines into a key cell fills in one row per line.
function parseBulk(text: string) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const pairs = lines.map(line => /^([^\s:=]+)\s*[:=]\s*(.*)$/.exec(line));
  if (!pairs.every(Boolean)) return null;
  return pairs.map(pair => kv(pair![1], pair![2]));
}

export function KVTable({ rows, onChange, vars, keyPlaceholder = "Name", valuePlaceholder = "Value", keyList, allowFiles, label, tokens }: KVTableProps) {
  // The empty last row becomes a real row when typed in. It keeps its id, so focus stays put.
  const [ghostId, setGhostId] = useState(uid);
  const display = [...rows, { id: ghostId, key: "", value: "", enabled: true } as KV];

  function edit(id: string, change: Partial<KV>) {
    if (id === ghostId) {
      onChange([...rows, { id, key: "", value: "", enabled: true, ...change }]);
      setGhostId(uid());
    } else onChange(rows.map(row => (row.id === id ? { ...row, ...change } : row)));
  }

  function pasteRows(event: ClipboardEvent<HTMLInputElement>, row: KV) {
    if (row.key) return;
    const text = event.clipboardData.getData("text");
    const parsed = /[\n:=]/.test(text) && !/^https?:/i.test(text) ? parseBulk(text) : null;
    if (!parsed) return;
    event.preventDefault();
    onChange([...rows.filter(item => item.id !== row.id), ...parsed]);
  }

  return (
    <div className="lab-kv" role="table" aria-label={label}>
      {display.map(row => {
        const isGhost = row.id === ghostId;
        return (
          <div className={`lab-kv-row${row.enabled ? "" : " off"}`} role="row" key={row.id}>
            <input type="checkbox" aria-label={`Include ${row.key || "row"}`} checked={row.enabled} disabled={isGhost} onChange={event => edit(row.id, { enabled: event.target.checked })} />
            <VarInput aria-label={keyPlaceholder} placeholder={keyPlaceholder} value={row.key} vars={vars} list={keyList} onChange={key => edit(row.id, { key })} onPaste={event => pasteRows(event, row)} />
            {row.isFile ? (
              <label className="lab-file">
                <input type="file" aria-label={`File for ${row.key || "row"}`} onChange={event => { const file = event.target.files?.[0]; if (file) { pickedFiles.set(row.id, file); edit(row.id, { value: file.name }); } }} />
                <span>{pickedFiles.has(row.id) ? row.value : row.value ? `Choose ${row.value} again` : "Choose a file"}</span>
              </label>
            ) : (
              <VarInput aria-label={valuePlaceholder} placeholder={valuePlaceholder} value={row.value} vars={vars} onChange={value => edit(row.id, { value })} />
            )}
            {!row.isFile && <TokenChip value={row.value} label={`${label}: ${row.key || "value"}`} tokens={tokens} />}
            {allowFiles && <select aria-label="Field type" value={row.isFile ? "file" : "text"} onChange={event => edit(row.id, { isFile: event.target.value === "file", value: "" })}><option value="text">Text</option><option value="file">File</option></select>}
            <button type="button" className="lab-icon" aria-label={`Remove ${row.key || "row"}`} title="Remove" disabled={isGhost} onClick={() => onChange(rows.filter(item => item.id !== row.id))}><X size={13} /></button>
          </div>
        );
      })}
    </div>
  );
}

export const COMMON_HEADERS = ["Accept", "Accept-Encoding", "Accept-Language", "Authorization", "Cache-Control", "Content-Type", "Cookie", "If-Match", "If-None-Match", "Origin", "Referer", "User-Agent", "X-API-Key", "X-Request-ID"];
