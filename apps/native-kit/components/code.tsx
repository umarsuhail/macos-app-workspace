"use client";
import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "../kit/utils";
import { useToast } from "../kit/toast";

/* A small TSX highlighter: comments, strings, keywords, JSX tags, attributes and numbers. */
const TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(<\/?[A-Za-z][\w.]*)|\b(import|from|export|default|function|return|const|let|var|if|else|for|of|in|new|type|interface|extends|async|await|true|false|null|undefined|typeof|as)\b|\b(\d+(?:\.\d+)?)\b|([a-zA-Z_][\w-]*)(?==)/g;

const tokenClass = [
  "",
  "italic text-muted-foreground",
  "text-gradient-to",
  "text-gradient-via",
  "text-gradient-from font-medium",
  "text-warning",
  "text-foreground/70",
];

export function highlight(code: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of code.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(code.slice(last, i));
    const group = m.slice(1).findIndex((g) => g !== undefined) + 1;
    if (group === 3) {
      // Keep the "<" plain, color the name
      const slash = m[0].startsWith("</") ? "</" : "<";
      out.push(slash, <span key={key++} className={tokenClass[3]}>{m[0].slice(slash.length)}</span>);
    } else out.push(<span key={key++} className={tokenClass[group]}>{m[0]}</span>);
    last = i + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const { toast } = useToast();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch {
          toast({ title: "Couldn't copy", description: "Select the text and copy it yourself.", variant: "destructive" });
        }
      }}
      className={cn(
        "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        className
      )}
    >
      {done ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
    </button>
  );
}

/** One shell command with a copy button. */
export function Command({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 rounded-lg border border-border surface-muted py-1.5 pl-3 pr-1.5 font-mono text-[13px]", className)}>
      <span aria-hidden="true" className="select-none text-gradient-from">$</span>
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{children}</code>
      <CopyButton text={children} label={`Copy: ${children}`} />
    </div>
  );
}

/** Highlighted source with a file name and copy button. */
export function CodeBlock({ code, title, className, maxHeight = "30rem" }: { code: string; title?: string; className?: string; maxHeight?: string }) {
  const html = useMemo(() => highlight(code), [code]);
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-muted/30", className)}>
      <div className="flex items-center gap-2 border-b border-border py-1 pl-3 pr-1.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-foreground/10" />
          <span className="size-2.5 rounded-full bg-foreground/10" />
          <span className="size-2.5 rounded-full bg-foreground/10" />
        </span>
        <span className="min-w-0 flex-1 truncate pl-2 font-mono text-xs text-muted-foreground">{title ?? "code"}</span>
        <CopyButton text={code} label={title ? `Copy ${title}` : "Copy code"} />
      </div>
      <pre className="overflow-auto p-4 font-mono text-[12.5px] leading-relaxed" style={{ maxHeight }} tabIndex={0}>
        <code>{html}</code>
      </pre>
    </div>
  );
}
