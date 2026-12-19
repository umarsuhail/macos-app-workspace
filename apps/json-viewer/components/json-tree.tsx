import { useState } from 'react';
import type { JsonValue as J } from '../types';
import { kind, pointerPart } from '../lib/json';

/** Big lists and objects show this many children at first, then more on request. */
const PAGE = 200;

export function Tree({
  value,
  path,
  label,
  level,
  collapsed,
  toggle,
  select,
  selectedPaths,
  query,
  visible,
  active,
}: {
  value: J;
  path: string;
  label: string;
  level: number;
  collapsed: Set<string>;
  toggle: (s: string) => void;
  select: (p: string, v: J) => void;
  selectedPaths: Set<string>;
  query: string;
  /** When set, only these rows are shown (search results and their parents). */
  visible?: Set<string> | null;
  /** The search match the user stepped to. */
  active?: string;
}) {
  const [limit, setLimit] = useState(PAGE);
  const container = value !== null && typeof value === 'object';
  const allEntries = container ? Object.entries(value) : [];
  const entries = visible
    ? allEntries.filter(([k]) => visible.has(path + '/' + pointerPart(k)))
    : allEntries;
  const shown = entries.slice(0, limit);
  const array = Array.isArray(value);
  const match =
    query &&
    `${label} ${container ? '' : String(value)}`.toLowerCase().includes(query.trim().toLowerCase());
  return (
    <div>
      <div
        data-path={path}
        className={`tree-row ${selectedPaths.has(path) ? 'selected' : ''} ${match ? 'match' : ''} ${active === path ? 'active-match' : ''}`}
        style={{ paddingLeft: 14 + level * 22 }}
      >
        <button
          className="chevron"
          aria-label={collapsed.has(path) ? 'Expand ' + label : 'Collapse ' + label}
          onClick={() => container && toggle(path)}
          disabled={!container}
        >
          {container ? (collapsed.has(path) ? '▸' : '▾') : '·'}
        </button>
        <button className="node" onClick={() => select(path, value)} title={'Select ' + (path || 'root')}>
          <span className="key">{label}</span>
          <span className="colon">: </span>
          {container ? (
            <>
              <span className="bracket">{array ? '[' : '{'}</span>
              <span className="hint">
                {allEntries.length} {array ? 'items' : 'keys'}
              </span>
              {collapsed.has(path) && <span className="bracket">{array ? ']' : '}'}</span>}
            </>
          ) : (
            <span className={kind(value)}>{JSON.stringify(value)}</span>
          )}
        </button>
        <span className="type-label">{kind(value)}</span>
      </div>
      {container && !collapsed.has(path) && (
        <>
          <div className="branches">
            {shown.map(([k, v]) => (
              <Tree
                key={k}
                value={v}
                label={k}
                path={path + '/' + pointerPart(k)}
                level={level + 1}
                collapsed={collapsed}
                toggle={toggle}
                select={select}
                selectedPaths={selectedPaths}
                query={query}
                visible={visible}
                active={active}
              />
            ))}
            {entries.length > shown.length && (
              <button
                className="tree-more"
                style={{ marginLeft: 39 + level * 22 }}
                onClick={() => setLimit((n) => n + PAGE * 5)}
              >
                Show {Math.min(entries.length - shown.length, PAGE * 5)} more of{' '}
                {entries.length - shown.length} hidden
              </button>
            )}
          </div>
          <div className="tree-close" style={{ paddingLeft: 39 + level * 22 }}>
            {array ? ']' : '}'}
          </div>
        </>
      )}
    </div>
  );
}
