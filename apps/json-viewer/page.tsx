'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JsonValue as J } from './types';
import {
  example,
  analyze,
  collectNonEmptyObjects,
  pointerPart,
  searchTree,
  type JsonNodeSelection,
} from './lib/json';
import { locateError } from './lib/repair';
import { Tree } from './components/json-tree';
import { JsonAnalysis } from './components/json-analysis';
import { NodeInspector } from './components/node-inspector';
import { JsonEditor } from './components/json-editor';
import { DataGenerator } from './components/data-generator';
import { QueryPanel, TablePanel, ComparePanel, ConvertPanel } from './components/json-tools';

const STORAGE_KEY = 'json-viewer-input-v1';
const TABS = [
  ['Tree view', '⌘'],
  ['Table', '▦'],
  ['Query', '$'],
  ['Compare', '⇄'],
  ['Convert', '⇢'],
  ['Code', '⟨ ⟩'],
  ['Analysis', '◴'],
] as const;
type Tab = (typeof TABS)[number][0];
const FOOTER: Record<Tab, string> = {
  'Tree view': 'Click any node to select & inspect',
  Table: 'Click a column to sort, a row to inspect',
  Query: 'JSONPath runs as you type',
  Compare: 'Changes from your input to the pasted version',
  Convert: 'Types and schema are inferred from your data',
  Code: 'Formatted with 2-space indentation',
  Analysis: 'Analysis updates as you type',
};
import './json-viewer.css';
export default function JsonViewer() {
  const [raw, setRaw] = useState(JSON.stringify(example, null, 2));
  const [tab, setTab] = useState<Tab>('Tree view');
  const [query, setQuery] = useState('');
  const [matchesOnly, setMatchesOnly] = useState(false);
  const [activeMatch, setActiveMatch] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [selection, setSelection] = useState<JsonNodeSelection[] | null>(null);
  const [notice, setNotice] = useState('');
  const parsed = useMemo(() => {
    try {
      return { value: JSON.parse(raw) as J, error: '' };
    } catch (e) {
      return { value: null, error: (e as Error).message };
    }
  }, [raw]);
  const stats = useMemo(() => analyze(parsed.value), [parsed.value]);
  const objectSelections = useMemo(() => collectNonEmptyObjects(parsed.value), [parsed.value]);
  const bytes = useMemo(() => new TextEncoder().encode(raw).length, [raw]);
  const errorAt = useMemo(() => (parsed.error ? locateError(raw, parsed.error) : null), [raw, parsed.error]);
  const search = useMemo(() => searchTree(parsed.value, query), [parsed.value, query]);
  const matchIndex = search.matches.length ? Math.min(activeMatch, search.matches.length - 1) : 0;

  // Keeps your last input between visits, in this browser only.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage is blocked; the sample stays.
    }
    restored.current = true;
    if (saved === null) return;
    const t = setTimeout(() => setRaw(saved), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    const t = setTimeout(() => {
      try {
        if (raw.length <= 2_000_000) localStorage.setItem(STORAGE_KEY, raw);
        else localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Too big for storage or storage is blocked.
      }
    }, 400);
    return () => clearTimeout(t);
  }, [raw]);

  function stepMatch(delta: number) {
    const n = search.matches.length;
    if (!n) return;
    const next = (matchIndex + delta + n) % n;
    setActiveMatch(next);
    setTab('Tree view');
    requestAnimationFrame(() => {
      const el = resultRef.current?.querySelector(`[data-path="${CSS.escape(search.matches[next])}"]`);
      el?.scrollIntoView({ block: 'center' });
    });
  }
  function update(s: string) {
    setRaw(s);
    setSelection(null);
  }
  function toast(s: string) {
    setNotice(s);
    setTimeout(() => setNotice(''), 2500);
  }
  async function copy(v: string) {
    try {
      await navigator.clipboard.writeText(v);
      toast('Copied to clipboard');
    } catch {
      toast('Clipboard unavailable. Select text and copy manually.');
    }
  }
  function save(text: string, name: string, type: string) {
    const u = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();
    URL.revokeObjectURL(u);
  }
  function download(v: J, name = 'data.json') {
    save(JSON.stringify(v, null, 2), name, 'application/json');
  }
  function selectOne(path: string, value: J) {
    setSelection([{ path, value }]);
  }
  function collapseAll() {
    const paths = new Set<string>();
    function walk(v: J, p: string) {
      if (v !== null && typeof v === 'object') {
        paths.add(p);
        Object.entries(v).forEach(([k, x]) => walk(x, p + '/' + pointerPart(k)));
      }
    }
    walk(parsed.value, '');
    setCollapsed(paths);
  }
  return (
    <div className="json-viewer">
      <div className="json-viewer-scroll">
        <section className="intro">
          <div className="eyebrow">YOUR EVERYDAY JSON WORKSPACE</div>
          <h1>
            Complex data. <span>Clearly simple.</span>
          </h1>
          <p>Paste, explore, and understand your JSON. No noise, just structure.</p>
        </section>
        <div className="workspace-bar">
          <div>
            <span className="workspace-dot" />
            Untitled workspace <span className="badge">JSON</span>
          </div>
          <button
            onClick={() => {
              update(JSON.stringify(example, null, 2));
              setCollapsed(new Set());
            }}
          >
            ↺ Load sample
          </button>
        </div>
        <DataGenerator
          toast={toast}
          onGenerate={(json) => {
            update(json);
            setCollapsed(new Set());
          }}
        />
        <section className="workspace">
          <JsonEditor raw={raw} update={update} parsed={parsed} bytes={bytes} errorAt={errorAt} toast={toast} />
          <div className="output-pane">
            <div className="pane-title tabs">
              <div role="tablist" aria-label="JSON output views">
                {TABS.map(([t, icon]) => (
                  <button
                    role="tab"
                    aria-selected={tab === t}
                    className={tab === t ? 'active' : ''}
                    key={t}
                    onClick={() => setTab(t)}
                  >
                    {icon} {t}
                  </button>
                ))}
              </div>
              <button
                disabled={!!parsed.error}
                onClick={() => copy(JSON.stringify(parsed.value, null, 2))}
              >
                ▣ Copy
              </button>
            </div>
            <div className="output-tools">
              <label className="search">
                <span>⌕</span>
                <input
                  aria-label="Search keys and values"
                  placeholder="Find a key or value…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveMatch(0);
                    setCollapsed(new Set());
                    setTab('Tree view');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      stepMatch(e.shiftKey ? -1 : 1);
                    }
                  }}
                />
                {query.trim() ? (
                  <span className="match-count" aria-live="polite">
                    {search.matches.length ? `${matchIndex + 1} of ${search.matches.length}` : 'No matches'}
                  </span>
                ) : (
                  <kbd>⌕</kbd>
                )}
              </label>
              {query.trim() && (
                <>
                  <button title="Previous match (Shift+Enter)" aria-label="Previous match" disabled={!search.matches.length} onClick={() => stepMatch(-1)}>
                    ↑
                  </button>
                  <button title="Next match (Enter)" aria-label="Next match" disabled={!search.matches.length} onClick={() => stepMatch(1)}>
                    ↓
                  </button>
                  <label className="toggle">
                    <input type="checkbox" checked={matchesOnly} onChange={(e) => setMatchesOnly(e.target.checked)} />
                    Matches only
                  </label>
                </>
              )}
              <button title="Expand all" onClick={() => setCollapsed(new Set())}>
                Expand all
              </button>
              <button title="Collapse all" onClick={collapseAll}>
                Collapse
              </button>
              <button
                title="Select all non-empty objects"
                disabled={!objectSelections.length}
                onClick={() => {
                  setSelection(objectSelections);
                  setCollapsed(new Set());
                  setTab('Tree view');
                }}
              >
                Select objects
              </button>
            </div>
            <div className="result" ref={resultRef}>
              {parsed.error ? (
                <div className="error">
                  <span>!</span>
                  <h3>Let’s straighten this out</h3>
                  <p>{parsed.error}</p>
                  {errorAt && (
                    <p>
                      Line {errorAt.line}, column {errorAt.column}:{' '}
                      <code>{raw.split('\n')[errorAt.line - 1]?.trim().slice(0, 80) || '(end of input)'}</code>
                    </p>
                  )}
                  <small>Your input stays here while you fix it. Repair can fix comments, quotes, trailing commas and missing brackets.</small>
                </div>
              ) : tab === 'Tree view' ? (
                <Tree
                  value={parsed.value}
                  path=""
                  label="root"
                  level={0}
                  collapsed={collapsed}
                  toggle={(p) =>
                    setCollapsed((s) => {
                      const n = new Set(s);
                      if (n.has(p)) n.delete(p);
                      else n.add(p);
                      return n;
                    })
                  }
                  select={(path, value) => setSelection([{ path, value }])}
                  selectedPaths={new Set(selection?.map(({ path }) => path) ?? [])}
                  query={query}
                  visible={matchesOnly && query.trim() ? search.visible : null}
                  active={search.matches[matchIndex]}
                />
              ) : tab === 'Table' ? (
                <TablePanel value={parsed.value} select={selectOne} save={save} />
              ) : tab === 'Query' ? (
                <QueryPanel value={parsed.value} select={selectOne} copy={copy} />
              ) : tab === 'Compare' ? (
                <ComparePanel value={parsed.value} select={selectOne} />
              ) : tab === 'Convert' ? (
                <ConvertPanel value={parsed.value} copy={copy} save={save} />
              ) : tab === 'Code' ? (
                <pre className="code">{JSON.stringify(parsed.value, null, 2)}</pre>
              ) : (
                <JsonAnalysis stats={stats} bytes={bytes} />
              )}
            </div>
            {selection && !parsed.error && (
              <NodeInspector
                selection={selection}
                onClose={() => setSelection(null)}
                copy={copy}
                download={download}
              />
            )}
            <div className="pane-footer">
              <span>
                {FOOTER[tab]}
              </span>
              <button disabled={!!parsed.error} onClick={() => download(parsed.value)}>
                ↓ Download JSON
              </button>
            </div>
          </div>
        </section>
      </div>
      {notice && (
        <div role="status" className="toast">
          ✓ {notice}
        </div>
      )}
    </div>
  );
}
