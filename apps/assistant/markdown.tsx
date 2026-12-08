"use client";

import { memo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

// A small Markdown renderer for chat replies. It builds React elements only, never
// HTML strings, so a reply can't inject markup or scripts into the page.

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ai-code">
      <div className="ai-code-bar">
        <span>{lang || "code"}</span>
        <button type="button" onClick={() => { void navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
          {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

const safeUrl = (url: string) => /^(https?:|mailto:)/i.test(url) ? url : null;

function inline(text: string, keyPrefix = ""): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(`+)([\s\S]+?)\1|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|(?<![\w*])\*(?!\s)([^*\n]+?)\*(?!\w)|(?<!\w)_(?!\s)([^_\n]+?)_(?!\w)|~~([\s\S]+?)~~|\[([^\]\n]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;
  let last = 0, match: RegExpExecArray | null, n = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const key = `${keyPrefix}${n++}`;
    const [, , code, bold, bold2, em, em2, strike, label, href, bare] = match;
    if (code !== undefined) out.push(<code key={key}>{code.trim()}</code>);
    else if (bold !== undefined || bold2 !== undefined) out.push(<strong key={key}>{inline(bold ?? bold2, `${key}-`)}</strong>);
    else if (em !== undefined || em2 !== undefined) out.push(<em key={key}>{inline(em ?? em2, `${key}-`)}</em>);
    else if (strike !== undefined) out.push(<del key={key}>{inline(strike, `${key}-`)}</del>);
    else if (label !== undefined) {
      const url = safeUrl(href);
      out.push(url ? <a key={key} href={url} target="_blank" rel="noreferrer noopener">{inline(label, `${key}-`)}</a> : match[0]);
    } else if (bare !== undefined) out.push(<a key={key} href={bare} target="_blank" rel="noreferrer noopener">{bare}</a>);
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function withBreaks(text: string, key: string) {
  return text.split("\n").flatMap((line, index) => index ? [<br key={`${key}br${index}`} />, ...inline(line, `${key}l${index}-`)] : inline(line, `${key}l${index}-`));
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());
const isTableDivider = (line?: string) => !!line && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

function blocks(source: string): ReactNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i], key = `b${i}`;
    const fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w+#.-]*)/);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++; // closing fence (or the end, while a reply is still streaming)
      out.push(<CodeBlock key={key} lang={fence[2]} code={body.join("\n")} />);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = Math.min(heading[1].length + 1, 6);
      const Tag = `h${level}` as "h2";
      out.push(<Tag key={key}>{inline(heading[2].replace(/#+\s*$/, ""), key)}</Tag>);
      i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push(<hr key={key} />); i++; continue; }
    if (line.includes("|") && isTableDivider(lines[i + 1])) {
      const head = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
      out.push(
        <div key={key} className="ai-table"><table>
          <thead><tr>{head.map((cell, c) => <th key={c}>{inline(cell, `${key}h${c}`)}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{head.map((_, c) => <td key={c}>{inline(row[c] ?? "", `${key}r${r}c${c}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key}>{blocks(quote.join("\n"))}</blockquote>);
      continue;
    }
    const item = line.match(LIST);
    if (item) {
      const ordered = /\d/.test(item[2]);
      const indent = item[1].length;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i].match(LIST);
        if (current && current[1].length <= indent + 1 && /\d/.test(current[2]) === ordered) { items.push(current[3]); i++; }
        else if (lines[i].trim() && (/^\s{2,}/.test(lines[i]) || (!current && items.length && !/^\s*$/.test(lines[i]) && !/^(#|>|```)/.test(lines[i].trim())))) { items[items.length - 1] += `\n${lines[i].replace(/^\s{2,4}/, "")}`; i++; }
        else if (!lines[i].trim() && lines[i + 1]?.match(LIST)) i++;
        else break;
      }
      const start = ordered ? parseInt(item[2], 10) : undefined;
      const children = items.map((text, n) => <li key={n}>{text.includes("\n") ? blocks(text) : inline(text, `${key}i${n}`)}</li>);
      out.push(ordered ? <ol key={key} start={start}>{children}</ol> : <ul key={key}>{children}</ul>);
      continue;
    }
    const paragraph: string[] = [lines[i++]];
    while (i < lines.length && lines[i].trim() && !/^(\s*(`{3,}|~{3,})|#{1,6}\s|\s*>)/.test(lines[i]) && !(paragraph.length && LIST.test(lines[i]))) paragraph.push(lines[i++]);
    out.push(<p key={key}>{withBreaks(paragraph.join("\n"), key)}</p>);
  }
  return out;
}

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return <div className="ai-md">{blocks(text)}</div>;
});
