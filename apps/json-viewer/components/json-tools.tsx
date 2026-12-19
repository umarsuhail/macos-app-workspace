'use client';
import { useMemo, useState } from 'react';
import type { JsonValue as J } from '../types';
import { kind, pointerToPath } from '../lib/json';
import { queryJson } from '../lib/query';
import { tableOf, sortRows, tableSources, valueAt, cellText } from '../lib/table';
import { diffJson } from '../lib/diff';
import { repairJson } from '../lib/repair';
import { toTypeScript, toJsonSchema, toYaml, toCsv } from '../lib/convert';

type Select = (path: string, value: J) => void;
type Copy = (text: string) => void;
type Save = (text: string, name: string, type: string) => void;

const preview = (v: J | undefined) => {
  const text = v === undefined ? '' : JSON.stringify(v);
  return text.length > 120 ? text.slice(0, 117) + '…' : text;
};

const QUERY_EXAMPLES = ['$..name', '$.*', '$..[?(@.id)]', '$..[0]'];

export function QueryPanel({ value, select, copy }: { value: J; select: Select; copy: Copy }) {
  const [expr, setExpr] = useState('$.*');
  const result = useMemo(() => {
    try {
      return { matches: queryJson(value, expr), error: '' };
    } catch (e) {
      return { matches: [], error: (e as Error).message };
    }
  }, [value, expr]);
  const shown = result.matches.slice(0, 500);
  return (
    <div className="tool-panel">
      <label className="search query-input">
        <span>$</span>
        <input
          aria-label="JSONPath query"
          spellCheck={false}
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="$.team.members[?(@.online)].name"
        />
      </label>
      <div className="chips">
        {QUERY_EXAMPLES.map((q) => (
          <button key={q} onClick={() => setExpr(q)}>
            {q}
          </button>
        ))}
        <span className="subtle">
          Filters: <code>[?(@.price &gt; 5 &amp;&amp; @.tags)]</code>, <code>=~ /text/i</code>, slices{' '}
          <code>[0:3]</code>
        </span>
      </div>
      {result.error ? (
        <p className="tool-error">{result.error}</p>
      ) : (
        <>
          <div className="tool-summary">
            <span>
              {result.matches.length} {result.matches.length === 1 ? 'match' : 'matches'}
            </span>
            <button
              disabled={!result.matches.length}
              onClick={() => copy(JSON.stringify(result.matches.map((m) => m.value), null, 2))}
            >
              Copy values
            </button>
            <button
              disabled={!result.matches.length}
              onClick={() => copy(result.matches.map((m) => pointerToPath(m.path)).join('\n'))}
            >
              Copy paths
            </button>
          </div>
          <ul className="result-list">
            {shown.map((m) => (
              <li key={m.path}>
                <button onClick={() => select(m.path, m.value)}>
                  <code>{pointerToPath(m.path)}</code>
                  <span className={kind(m.value)}>{preview(m.value)}</span>
                </button>
              </li>
            ))}
          </ul>
          {result.matches.length > shown.length && (
            <p className="subtle">Showing the first {shown.length}. Narrow the query to see the rest.</p>
          )}
        </>
      )}
    </div>
  );
}

export function TablePanel({
  value,
  select,
  save,
}: {
  value: J;
  select: Select;
  save: Save;
}) {
  const sources = useMemo(() => tableSources(value), [value]);
  const [chosen, setChosen] = useState<string | null>(null);
  const source = chosen !== null && sources.includes(chosen) ? chosen : (sources[0] ?? null);
  const [sort, setSort] = useState<{ col: number; dir: 'asc' | 'desc' } | null>(null);
  const [limit, setLimit] = useState(200);
  const node = source === null ? undefined : valueAt(value, source);
  const table = useMemo(() => (node === undefined ? null : tableOf(node)), [node]);
  const rows = useMemo(
    () => (table && sort ? sortRows(table.rows, sort.col, sort.dir) : (table?.rows ?? [])),
    [table, sort],
  );
  if (!table || source === null) {
    return (
      <div className="tool-panel empty-tool">
        <p>There’s no list here to show as a table. Lists of records, like a list of users, appear here.</p>
      </div>
    );
  }
  return (
    <div className="tool-panel">
      <div className="tool-summary">
        <label>
          List
          <select
            aria-label="List to show"
            value={source}
            onChange={(e) => {
              setChosen(e.target.value);
              setSort(null);
              setLimit(200);
            }}
          >
            {sources.map((s) => (
              <option key={s} value={s}>
                {pointerToPath(s)}
              </option>
            ))}
          </select>
        </label>
        <span>
          {table.rows.length} rows · {table.columns.length} columns
        </span>
        <button onClick={() => save(toCsv(node as J), 'table.csv', 'text/csv')}>↓ CSV</button>
      </div>
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              {table.columns.map((c, i) => (
                <th key={c} aria-sort={sort?.col === i ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button
                    onClick={() =>
                      setSort((s) =>
                        s?.col === i ? (s.dir === 'asc' ? { col: i, dir: 'desc' } : null) : { col: i, dir: 'asc' },
                      )
                    }
                  >
                    {c} {sort?.col === i ? (sort.dir === 'asc' ? '↑' : '↓') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r) => (
              <tr key={r.path} onClick={() => select(source + r.path, valueAt(node as J, r.path) as J)}>
                <td className="row-key">{r.path.slice(1).replace(/~1/g, '/').replace(/~0/g, '~')}</td>
                {r.cells.map((c, i) => (
                  <td key={i} className={c === undefined ? 'missing' : kind(c)} title={cellText(c)}>
                    {preview(c === undefined ? undefined : c).replace(/^"(.*)"$/, '$1')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button className="tree-more" onClick={() => setLimit((n) => n + 1000)}>
          Show {Math.min(rows.length - limit, 1000)} more rows
        </button>
      )}
    </div>
  );
}

const OP_LABEL = { added: 'Added', removed: 'Removed', changed: 'Changed' } as const;

export function ComparePanel({ value, select }: { value: J; select: Select }) {
  const [other, setOther] = useState('');
  const parsed = useMemo(() => {
    if (!other.trim()) return null;
    try {
      return { value: JSON.parse(other) as J, error: '' };
    } catch {
      try {
        return { value: JSON.parse(repairJson(other)) as J, error: '', repaired: true };
      } catch (e) {
        return { value: null, error: (e as Error).message };
      }
    }
  }, [other]);
  const changes = useMemo(
    () => (parsed && !parsed.error ? diffJson(value, parsed.value) : []),
    [value, parsed],
  );
  const counts = { added: 0, removed: 0, changed: 0 };
  for (const c of changes) counts[c.op]++;
  return (
    <div className="tool-panel">
      <p className="subtle">
        Paste another version to see what changed from your input. Records with an <code>id</code> are matched
        even when their order changed.
      </p>
      <textarea
        className="compare-input"
        aria-label="Other version of the JSON"
        spellCheck={false}
        value={other}
        onChange={(e) => setOther(e.target.value)}
        placeholder="Paste the other version here…"
      />
      {parsed?.error && <p className="tool-error">{parsed.error}</p>}
      {parsed && !parsed.error && (
        <>
          <div className="tool-summary">
            {changes.length ? (
              <span>
                <b className="diff-added">+{counts.added}</b> <b className="diff-removed">−{counts.removed}</b>{' '}
                <b className="diff-changed">~{counts.changed}</b>
              </span>
            ) : (
              <span>Both versions are the same.</span>
            )}
            {'repaired' in parsed && parsed.repaired && <span className="subtle">Repaired before comparing</span>}
          </div>
          <ul className="result-list diff-list">
            {changes.slice(0, 1000).map((c, i) => (
              <li key={i} className={`diff-${c.op}`}>
                <button
                  onClick={() => {
                    const here = c.op === 'added' ? undefined : valueAt(value, c.path);
                    if (here !== undefined) select(c.path, here);
                  }}
                >
                  <span className="diff-op">{OP_LABEL[c.op]}</span>
                  <code>{pointerToPath(c.path)}</code>
                  <span>
                    {c.op === 'changed'
                      ? `${preview(c.before)} → ${preview(c.after)}`
                      : preview(c.op === 'added' ? c.after : c.before)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const FORMATS = {
  typescript: { label: 'TypeScript types', file: 'types.ts', type: 'text/plain' },
  schema: { label: 'JSON Schema', file: 'schema.json', type: 'application/json' },
  yaml: { label: 'YAML', file: 'data.yaml', type: 'text/yaml' },
  csv: { label: 'CSV', file: 'data.csv', type: 'text/csv' },
  minified: { label: 'Minified JSON', file: 'data.min.json', type: 'application/json' },
} as const;
type Format = keyof typeof FORMATS;

export function ConvertPanel({ value, copy, save }: { value: J; copy: Copy; save: Save }) {
  const [format, setFormat] = useState<Format>('typescript');
  const [rootName, setRootName] = useState('Root');
  const output = useMemo(() => {
    try {
      const text =
        format === 'typescript'
          ? toTypeScript(value, /^[A-Za-z_$][\w$]*$/.test(rootName) ? rootName : 'Root')
          : format === 'schema'
            ? JSON.stringify(toJsonSchema(value), null, 2)
            : format === 'yaml'
              ? toYaml(value)
              : format === 'csv'
                ? toCsv(value)
                : JSON.stringify(value);
      return { text, error: '' };
    } catch (e) {
      return { text: '', error: (e as Error).message };
    }
  }, [value, format, rootName]);
  const meta = FORMATS[format];
  return (
    <div className="tool-panel">
      <div className="tool-summary">
        <div className="segmented" role="radiogroup" aria-label="Export format">
          {(Object.keys(FORMATS) as Format[]).map((f) => (
            <button key={f} role="radio" aria-checked={format === f} className={format === f ? 'active' : ''} onClick={() => setFormat(f)}>
              {FORMATS[f].label}
            </button>
          ))}
        </div>
        {format === 'typescript' && (
          <label>
            Name
            <input className="small-input" aria-label="Root type name" value={rootName} onChange={(e) => setRootName(e.target.value)} />
          </label>
        )}
      </div>
      {output.error ? (
        <p className="tool-error">{output.error}</p>
      ) : (
        <>
          <pre className="code convert-output">{output.text}</pre>
          <div className="tool-summary">
            <button onClick={() => copy(output.text)}>▣ Copy</button>
            <button onClick={() => save(output.text, meta.file, meta.type)}>↓ Download {meta.file}</button>
          </div>
        </>
      )}
    </div>
  );
}
