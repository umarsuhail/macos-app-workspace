import { useRef } from 'react';
import type { JsonValue as J } from '../types';
import { sortKeys } from '../lib/json';
import { repairJson } from '../lib/repair';

export type ErrorSpot = { position: number; line: number; column: number } | null;

export function JsonEditor({
  raw,
  update,
  parsed,
  bytes,
  errorAt,
  toast,
}: {
  raw: string;
  update: (s: string) => void;
  parsed: { value: J; error: string };
  bytes: number;
  errorAt: ErrorSpot;
  toast: (s: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const lines = raw.split('\n').length;
  function goToError() {
    const ta = area.current;
    if (!ta || !errorAt) return;
    ta.focus();
    ta.setSelectionRange(errorAt.position, Math.min(errorAt.position + 1, raw.length));
    const lineHeight = ta.scrollHeight / Math.max(lines, 1);
    ta.scrollTop = Math.max(0, (errorAt.line - 3) * lineHeight);
  }
  function repair() {
    try {
      update(repairJson(raw));
      toast('Repaired. Check the result before you use it.');
    } catch (e) {
      toast((e as Error).message);
    }
  }
  return (
    <div className="input-pane">
      <div className="pane-title">
        <span>
          <b className="small-icon">{'{ }'}</b> Input
        </span>
        <span className="subtle">JSON</span>
      </div>
      <div className="input-tools">
        <button
          disabled={!!parsed.error}
          onClick={() => update(JSON.stringify(parsed.value, null, 2))}
        >
          ≡ Format
        </button>
        <button disabled={!!parsed.error} onClick={() => update(JSON.stringify(parsed.value))}>
          ↔ Minify
        </button>
        <button
          disabled={!!parsed.error}
          title="Sort object keys A to Z at every level"
          onClick={() => update(JSON.stringify(sortKeys(parsed.value), null, 2))}
        >
          ↧ Sort keys
        </button>
        <button
          disabled={!parsed.error || !raw.trim()}
          title="Fix comments, quotes, trailing commas and missing brackets"
          onClick={repair}
        >
          ✚ Repair
        </button>
        <div className="spacer" />
        <button onClick={() => file.current?.click()}>↥ Upload</button>
        <button onClick={() => update('')} aria-label="Clear input">
          ×
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,.geojson,.jsonc,.json5,application/json,text/plain"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) update(await f.text());
            e.target.value = '';
          }}
        />
      </div>
      <div
        className="editor"
        onDragOver={(e) => e.preventDefault()}
        onDrop={async (e) => {
          const f = e.dataTransfer.files?.[0];
          if (!f) return;
          e.preventDefault();
          update(await f.text());
        }}
      >
        <div className="line-numbers" aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => (
            <div key={i} className={errorAt?.line === i + 1 ? 'error-line' : undefined}>
              {i + 1}
            </div>
          ))}
        </div>
        <textarea
          ref={area}
          aria-label="JSON input"
          spellCheck={false}
          value={raw}
          onChange={(e) => update(e.target.value)}
          placeholder="Paste or drop JSON here. Broken JSON can be repaired."
        />
      </div>
      <div className="pane-footer">
        {parsed.error ? (
          <span className="invalid">
            ○ Invalid JSON
            {errorAt && (
              <button className="link-button" onClick={goToError}>
                line {errorAt.line}, column {errorAt.column}
              </button>
            )}
          </span>
        ) : (
          <span className="valid">● Valid JSON</span>
        )}
        <span>
          {lines} lines <b>·</b> {(bytes / 1024).toFixed(2)} KB
        </span>
      </div>
    </div>
  );
}
