"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Copy, ListChecks, Variable } from "lucide-react";
import { TokenChip } from "./fields";
import { childPath } from "./model";
import { findToken } from "./token";

const PAGE = 100;
const MAX_MATCHES = 2000;

export type TreeActions = {
  copy: (text: string, what: string) => void;
  addCheck: (path: string, value: unknown) => void;
  capture: (path: string) => void;
  decode: (token: string, label: string) => void;
};

type Filter = { query: string; visible: Set<string>; whole: Set<string> };
type Context = { openDepth: number; filter: Filter | null; actions: TreeActions | null };

const isContainer = (value: unknown): value is object => value !== null && typeof value === "object";
const entriesOf = (value: object) => (Array.isArray(value) ? value.map((item, index): [string, unknown] => [String(index), item]) : Object.entries(value));

function buildFilter(root: unknown, query: string) {
  const needle = query.toLowerCase();
  const visible = new Set<string>(), whole = new Set<string>();
  let matches = 0;
  function walk(value: unknown, path: string, ancestors: string[]) {
    if (matches >= MAX_MATCHES || !isContainer(value)) return;
    const isArray = Array.isArray(value);
    for (const [key, child] of entriesOf(value)) {
      const next = childPath(path, key, isArray);
      const keyHit = !isArray && key.toLowerCase().includes(needle);
      const valueHit = !isContainer(child) && String(child).toLowerCase().includes(needle);
      if (keyHit || valueHit) {
        matches++;
        visible.add(next);
        ancestors.forEach(item => visible.add(item));
        if (path) visible.add(path);
        if (keyHit) whole.add(next);
      }
      walk(child, next, path ? [...ancestors, path] : ancestors);
    }
  }
  walk(root, "", []);
  return { filter: { query: needle, visible, whole }, matches, capped: matches >= MAX_MATCHES };
}

function Marked({ text, query }: { text: string; query?: string }) {
  if (!query) return <>{text}</>;
  const at = text.toLowerCase().indexOf(query);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

function Node({ name, value, path, depth, showAll, context }: { name: string | null; value: unknown; path: string; depth: number; showAll: boolean; context: Context }) {
  const container = isContainer(value);
  const [open, setOpen] = useState(depth < context.openDepth);
  const [limit, setLimit] = useState(PAGE);
  const { filter, actions } = context;
  const expanded = container && (open || (!!filter && !showAll));
  const isArray = Array.isArray(value);
  const query = filter?.query;

  const rawChildren = expanded ? entriesOf(value) : [];
  const children = filter && !showAll ? rawChildren.filter(([key]) => filter.visible.has(childPath(path, key, isArray))) : rawChildren;
  const size = container ? (isArray ? value.length : Object.keys(value).length) : 0;
  const display = typeof value === "string" ? `"${value}"` : String(value);
  const kind = value === null ? "null" : typeof value;

  return (
    <div className="lab-node">
      <div className="lab-node-row" style={{ paddingLeft: depth * 16 + 4 }}>
        {container ? (
          <button type="button" className="lab-node-toggle" aria-expanded={expanded} aria-label={`${expanded ? "Collapse" : "Expand"} ${name ?? "root"}`} onClick={() => setOpen(!open)}>{expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</button>
        ) : <span className="lab-node-spacer" />}
        {name !== null && <span className="lab-key"><Marked text={name} query={query} /><span className="lab-colon">:</span></span>}
        {container ? (
          <button type="button" className="lab-summary" onClick={() => setOpen(!open)}>{isArray ? `[ ${size} item${size === 1 ? "" : "s"} ]` : `{ ${size} key${size === 1 ? "" : "s"} }`}</button>
        ) : (
          <span className={`lab-value ${kind}`}><Marked text={display} query={query} />{actions && typeof value === "string" && <TokenChip value={value} label={`the response: ${path}`} tokens={{ find: findToken, open: actions.decode }} />}</span>
        )}
        {actions && name !== null && (
          <span className="lab-node-actions">
            <button type="button" title={`Test this value on every send (${path})`} aria-label={`Add a check for ${path}`} onClick={() => actions.addCheck(path, value)}><ListChecks size={12} /><span>Check</span></button>
            <button type="button" title={`Keep this value in a variable, updated on every send (${path})`} aria-label={`Save ${path} as a variable`} onClick={() => actions.capture(path)}><Variable size={12} /><span>Variable</span></button>
            <button type="button" title={`Copy path: ${path}`} aria-label={`Copy path ${path}`} onClick={() => actions.copy(path, "Path")}><Copy size={12} /><span>Path</span></button>
          </span>
        )}
      </div>
      {expanded && children.slice(0, limit).map(([key, child]) => {
        const next = childPath(path, key, isArray);
        return <Node key={key} name={key} value={child} path={next} depth={depth + 1} showAll={showAll || !!filter?.whole.has(next)} context={context} />;
      })}
      {expanded && children.length > limit && (
        <button type="button" className="lab-more" style={{ marginLeft: (depth + 1) * 16 + 4 }} onClick={() => setLimit(limit + PAGE * 5)}>Show more ({(children.length - limit).toLocaleString()} left)</button>
      )}
    </div>
  );
}

export function JsonTree({ value, actions, query, openDepth }: { value: unknown; actions: TreeActions | null; query: string; openDepth: number }) {
  const result = useMemo(() => (query ? buildFilter(value, query) : null), [value, query]);
  const context: Context = { openDepth, filter: result?.filter ?? null, actions };
  if (result && !result.matches) return <p className="lab-muted lab-tree-empty">Nothing matches &ldquo;{query}&rdquo;.</p>;

  // Rendering top-level entries directly saves a level of indent on every response.
  const rootChildren = isContainer(value) ? entriesOf(value) : null;
  const isArray = Array.isArray(value);
  return (
    <div className="lab-tree" key={query ? "filtered" : "all"}>
      {result && <p className="lab-muted lab-tree-count">{result.capped ? `First ${MAX_MATCHES.toLocaleString()} matches` : `${result.matches.toLocaleString()} match${result.matches === 1 ? "" : "es"}`}</p>}
      {rootChildren ? (
        <RootChildren items={rootChildren} isArray={isArray} context={context} />
      ) : <Node name={null} value={value} path="" depth={0} showAll={false} context={context} />}
    </div>
  );
}

function RootChildren({ items, isArray, context }: { items: [string, unknown][]; isArray: boolean; context: Context }) {
  const [limit, setLimit] = useState(PAGE);
  const { filter } = context;
  const shown = filter ? items.filter(([key]) => filter.visible.has(childPath("", key, isArray))) : items;
  if (!items.length) return <p className="lab-muted lab-tree-empty">Empty {isArray ? "array" : "object"}.</p>;
  return (
    <>
      {shown.slice(0, limit).map(([key, child]) => {
        const path = childPath("", key, isArray);
        return <Node key={key} name={key} value={child} path={path} depth={0} showAll={!!filter?.whole.has(path)} context={context} />;
      })}
      {shown.length > limit && <button type="button" className="lab-more" onClick={() => setLimit(limit + PAGE * 5)}>Show more ({(shown.length - limit).toLocaleString()} left)</button>}
    </>
  );
}
