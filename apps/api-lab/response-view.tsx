"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleCheck, CircleX, Copy, Download, LoaderCircle, Square, TriangleAlert } from "lucide-react";
import { TokenChip } from "./fields";
import { comparableText, diffLines, foldDiff, formatMs, formatSize, headerValue, readPath, statusHint, type CheckResult, type LabResponse, type Panel } from "./model";
import { JsonTree, type TreeActions } from "./json-tree";
import type { Failure } from "./send";
import { findToken } from "./token";

const RAW_LIMIT = 1_000_000;

export type TabResult = { response?: LabResponse; failure?: Failure; checks?: CheckResult[]; captured?: string[]; at: number; previous?: { response: LabResponse; at: number } };
type View = "body" | "headers" | "cookies" | "checks" | "changes";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

function Changes({ response, previous }: { response: LabResponse; previous: { response: LabResponse; at: number } }) {
  const before = previous.response;
  const lines = useMemo(() => diffLines(comparableText(before), comparableText(response)), [before, response]);
  const added = lines?.filter(line => line.kind === "add").length ?? 0, removed = lines?.filter(line => line.kind === "remove").length ?? 0;
  const chunks = useMemo(() => (lines && (added || removed) ? foldDiff(lines) : []), [lines, added, removed]);
  const facts = [
    before.status !== response.status ? `Status ${before.status} → ${response.status}` : "",
    `Time ${formatMs(before.total)} → ${formatMs(response.total)}`,
    before.bytes.length !== response.bytes.length ? `Size ${formatSize(before.bytes.length)} → ${formatSize(response.bytes.length)}` : "",
  ].filter(Boolean);
  return (
    <div className="lab-changes">
      <p className="lab-changes-head">
        <span>Compared with the response at {new Date(previous.at).toLocaleTimeString()}</span>
        {facts.map(fact => <small key={fact}>{fact}</small>)}
      </p>
      {!lines && <div className="lab-center"><p className="lab-muted">These bodies are too large to compare line by line.</p></div>}
      {lines && !added && !removed && <div className="lab-center"><p className="lab-muted">The body is the same as last time.</p></div>}
      {chunks.length > 0 && (
        <>
          <p className="lab-changes-count"><b className="add">+{plural(added, "line")}</b> <b className="remove">−{plural(removed, "line")}</b></p>
          <div className="lab-body-scroll">
            <pre className="lab-diff">{chunks.map((chunk, index) => (chunk.kind === "skipped"
              ? <span key={index} className="skip">{`⋯ ${plural(chunk.count, "unchanged line")}\n`}</span>
              : chunk.lines.map((line, at) => <span key={`${index}-${at}`} className={line.kind}>{`${line.kind === "add" ? "+" : line.kind === "remove" ? "−" : " "} ${line.text}\n`}</span>)))}</pre>
          </div>
        </>
      )}
    </div>
  );
}

function parseCookie(line: string) {
  const [pair, ...attributes] = line.split(";");
  const at = pair.indexOf("=");
  return { name: at < 0 ? pair.trim() : pair.slice(0, at).trim(), value: at < 0 ? "" : pair.slice(at + 1).trim(), attributes: attributes.map(item => item.trim()).filter(Boolean).join(" · ") };
}

const EXTENSIONS: [RegExp, string][] = [[/json/, "json"], [/html/, "html"], [/xml/, "xml"], [/csv/, "csv"], [/pdf/, "pdf"], [/png/, "png"], [/jpe?g/, "jpg"], [/gif/, "gif"], [/webp/, "webp"], [/svg/, "svg"], [/text/, "txt"]];

function download(response: LabResponse) {
  const url = URL.createObjectURL(new Blob([response.bytes as BlobPart], { type: response.contentType || "application/octet-stream" }));
  let name = "response";
  try { name = new URL(response.finalUrl).pathname.split("/").filter(Boolean).at(-1) ?? name; } catch { /* Keeps the default name. */ }
  const extension = EXTENSIONS.find(([pattern]) => pattern.test(response.contentType))?.[1];
  const link = document.createElement("a");
  link.href = url;
  link.download = extension && !name.includes(".") ? `${name}.${extension}` : name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ImagePreview({ response }: { response: LabResponse }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([response.bytes as BlobPart], { type: response.contentType })), [response]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // eslint-disable-next-line @next/next/no-img-element -- a blob of the response, not a site asset
  return <div className="lab-image"><img src={url} alt="Response" /></div>;
}

function ResponseBody({ response, actions }: { response: LabResponse; actions: TreeActions }) {
  const isHtml = /html/i.test(response.contentType);
  const [mode, setMode] = useState<"pretty" | "raw" | "preview">(isHtml ? "preview" : "pretty");
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState({ value: 2, version: 0 });
  const pathMode = query.startsWith("$");
  const pathResult = useMemo(() => {
    if (!pathMode || !response.isJson) return null;
    const found = readPath(response.json, query);
    return found.length === 1 ? found[0] : found;
  }, [pathMode, query, response]);

  if (/^image\//i.test(response.contentType) && !/svg/i.test(response.contentType)) return <ImagePreview response={response} />;
  if (response.text === null) {
    return <div className="lab-center"><p>This is a binary response ({response.contentType || "unknown type"}, {formatSize(response.bytes.length)}).</p><button type="button" className="lab-button" onClick={() => download(response)}><Download size={14} /> Download</button></div>;
  }
  if (!response.text) return <div className="lab-center"><p className="lab-muted">The response has no body.</p></div>;

  const raw = response.text.length > RAW_LIMIT ? response.text.slice(0, RAW_LIMIT) : response.text;
  const canPretty = response.isJson;
  const effective = mode === "pretty" && !canPretty ? "raw" : mode;
  return (
    <div className="lab-body-view">
      <div className="lab-body-tools">
        <div className="lab-segment" role="group" aria-label="Body view">
          {canPretty && <button type="button" className={effective === "pretty" ? "active" : ""} aria-pressed={effective === "pretty"} onClick={() => setMode("pretty")}>Tree</button>}
          <button type="button" className={effective === "raw" ? "active" : ""} aria-pressed={effective === "raw"} onClick={() => setMode("raw")}>Raw</button>
          {isHtml && <button type="button" className={effective === "preview" ? "active" : ""} aria-pressed={effective === "preview"} onClick={() => setMode("preview")}>Preview</button>}
        </div>
        {effective === "pretty" && (
          <>
            <input className="lab-filter" aria-label="Filter response" placeholder="Filter, or $.items[*].id" value={query} spellCheck={false} onChange={event => setQuery(event.target.value)} />
            <button type="button" className="lab-link" onClick={() => setDepth(current => ({ value: 8, version: current.version + 1 }))}>Expand all</button>
            <button type="button" className="lab-link" onClick={() => setDepth(current => ({ value: 1, version: current.version + 1 }))}>Collapse</button>
          </>
        )}
      </div>
      <div className="lab-body-scroll">
        {effective === "pretty" && (pathMode
          ? <JsonTree key="path" value={pathResult} actions={null} query="" openDepth={4} />
          : <JsonTree key={depth.version} value={response.json} actions={actions} query={query} openDepth={depth.value} />)}
        {effective === "raw" && <pre className="lab-raw">{response.isJson ? JSON.stringify(response.json, null, 2).slice(0, RAW_LIMIT) : raw}{response.text.length > RAW_LIMIT ? "\n\n… showing the first 1 MB. Download for the rest." : ""}</pre>}
        {/* No sandbox permissions: the page can render, but its scripts can't run. */}
        {effective === "preview" && <iframe className="lab-preview" title="HTML preview" sandbox="" srcDoc={response.text} />}
      </div>
    </div>
  );
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(timer); }, []);
  return <>{formatMs(Math.max(0, now - startedAt))}</>;
}

type ResponseViewProps = {
  result?: TabResult;
  sendingSince: number | null;
  actions: TreeActions;
  onCancel: () => void;
  onOpenPanel: (panel: Panel) => void;
  onTryExample: () => void;
};

export function ResponseView({ result, sendingSince, actions, onCancel, onOpenPanel, onTryExample }: ResponseViewProps) {
  const [view, setView] = useState<View>("body");

  if (sendingSince !== null) {
    return (
      <div className="lab-center" aria-live="polite">
        <LoaderCircle className="lab-spin" size={22} />
        <p>Waiting for a response… <Elapsed startedAt={sendingSince} /></p>
        <button type="button" className="lab-button" onClick={onCancel}><Square size={12} /> Cancel</button>
      </div>
    );
  }
  if (!result) {
    return (
      <div className="lab-center lab-welcome">
        <h2>Paste a URL or a cURL command, then press Enter</h2>
        <dl>
          <div><dt><kbd>Ctrl</kbd> <kbd>Enter</kbd></dt><dd>Send from anywhere</dd></div>
          <div><dt><kbd>Ctrl</kbd> <kbd>S</kbd></dt><dd>Save, no dialog</dd></div>
          <div><dt><kbd>Ctrl</kbd> <kbd>L</kbd></dt><dd>Jump to the URL</dd></div>
          <div><dt><kbd>Alt</kbd> <kbd>T</kbd> / <kbd>W</kbd></dt><dd>New or close tab</dd></div>
          <div><dt><kbd>{"{{"}</kbd></dt><dd>Insert a variable</dd></div>
        </dl>
        <button type="button" className="lab-button" onClick={onTryExample}>Try an example request</button>
      </div>
    );
  }
  if (result.failure) {
    return (
      <div className="lab-center lab-failure" role="alert">
        <TriangleAlert size={22} />
        <h2>{result.failure.title}</h2>
        <p>{result.failure.detail}</p>
        {result.failure.hint && <p className="lab-muted">{result.failure.hint}</p>}
      </div>
    );
  }

  const response = result.response!;
  const checks = result.checks ?? [];
  const passed = checks.filter(check => check.pass).length;
  const hint = response.status >= 400 ? statusHint(response.status) : undefined;
  const cookies = response.headers.filter(([key]) => key.toLowerCase() === "set-cookie").map(([, value]) => parseCookie(value));
  const retryAfter = response.status === 429 ? headerValue(response, "retry-after") : undefined;
  const statusClass = `s${String(response.status)[0]}`;

  return (
    <div className="lab-response">
      <div className="lab-response-head">
        <strong className={`lab-status ${statusClass}`}>{response.status} {response.statusText}</strong>
        <span title={response.ttfb !== null ? `First byte after ${formatMs(response.ttfb)}` : undefined}>{formatMs(response.total)}</span>
        <span>{formatSize(response.bytes.length)}</span>
        {checks.length > 0 && <button type="button" className={`lab-check-count ${passed === checks.length ? "pass" : "fail"}`} onClick={() => setView("checks")}>{passed === checks.length ? <CircleCheck size={13} /> : <CircleX size={13} />}{passed}/{checks.length} checks</button>}
        <span className="lab-via" title={response.via === "server" ? "Sent from the server, so CORS doesn't apply" : "Sent directly from your browser, so CORS applies and only some headers are visible"}>via {response.via}</span>
        <span className="lab-spacer" />
        <button type="button" className="lab-icon" title="Copy body" aria-label="Copy body" disabled={response.text === null} onClick={() => actions.copy(response.text ?? "", "Body")}><Copy size={14} /></button>
        <button type="button" className="lab-icon" title="Download body" aria-label="Download body" onClick={() => download(response)}><Download size={14} /></button>
      </div>
      {hint && (
        <p className="lab-hint">
          {hint.hint}{retryAfter ? ` The server asks you to wait ${retryAfter}${/^\d+$/.test(retryAfter) ? " seconds" : ""}.` : ""}
          {hint.panel && <button type="button" className="lab-link" onClick={() => onOpenPanel(hint.panel!)}>Open {hint.panel}</button>}
        </p>
      )}
      {response.redirected && <p className="lab-hint">Redirected to {response.finalUrl}</p>}
      {response.truncated && <p className="lab-hint">This response was over 32 MB, so only the start of it is shown.</p>}
      {result.captured && result.captured.length > 0 && <p className="lab-hint good">Updated {result.captured.map(name => `{{${name}}}`).join(", ")}</p>}

      <div className="lab-tabs-small" role="tablist" aria-label="Response">
        {(["body", "headers", "cookies", "checks", ...(result.previous ? ["changes"] : [])] as View[]).map(name => (
          <button key={name} type="button" role="tab" aria-selected={view === name} className={view === name ? "active" : ""} onClick={() => setView(name)}>
            {name[0].toUpperCase() + name.slice(1)}
            {name === "headers" && <small>{response.headers.length}</small>}
            {name === "cookies" && cookies.length > 0 && <small>{cookies.length}</small>}
            {name === "checks" && checks.length > 0 && <small>{passed}/{checks.length}</small>}
          </button>
        ))}
      </div>

      <div className="lab-response-panel">
        {/* Keyed by type, not by send, so a filter survives re-sending the same request. */}
        {view === "body" && <ResponseBody key={response.contentType} response={response} actions={actions} />}
        {view === "headers" && (
          <div className="lab-table-scroll">
            {response.via === "browser" && <p className="lab-hint">Sent from the browser, which only exposes the headers the server allows. Send through the server to see them all.</p>}
            <table className="lab-table"><tbody>{response.headers.map(([key, value], index) => (
              <tr key={`${key}-${index}`}><th>{key}</th><td>{value}<TokenChip value={value} label={`the response header ${key}`} tokens={{ find: findToken, open: actions.decode }} /></td><td><button type="button" className="lab-icon" aria-label={`Copy ${key}`} title="Copy value" onClick={() => actions.copy(value, key)}><Copy size={12} /></button></td></tr>
            ))}</tbody></table>
          </div>
        )}
        {view === "cookies" && (cookies.length ? (
          <div className="lab-table-scroll"><table className="lab-table"><tbody>{cookies.map((cookie, index) => <tr key={`${cookie.name}-${index}`}><th>{cookie.name}</th><td>{cookie.value}<small>{cookie.attributes}</small></td></tr>)}</tbody></table></div>
        ) : <div className="lab-center"><p className="lab-muted">{response.via === "browser" ? "Browsers hide cookies from page scripts. Send through the server to see them." : "The server didn't set any cookies."}</p></div>)}
        {view === "changes" && result.previous && <Changes response={response} previous={result.previous} />}
        {view === "checks" && (checks.length ? (
          <ul className="lab-results">{checks.map(check => <li key={check.id} className={check.pass ? "pass" : "fail"}>{check.pass ? <CircleCheck size={14} /> : <CircleX size={14} />}<span>{check.label}</span><small>{check.actual}</small></li>)}</ul>
        ) : <div className="lab-center"><p className="lab-muted">No checks yet. Hover over a value in the body and choose Check, or add one in the Checks tab above.</p></div>)}
      </div>
    </div>
  );
}
