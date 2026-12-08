"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "../kit/utils";
import { useToast } from "../kit/toast";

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
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className
      )}
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}

/** One shell command with a copy button. */
export function Command({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 rounded-lg border border-border surface-muted py-1.5 pl-3 pr-1.5 font-mono text-[13px]", className)}>
      <span aria-hidden="true" className="select-none text-muted-foreground">$</span>
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{children}</code>
      <CopyButton text={children} label={`Copy: ${children}`} />
    </div>
  );
}

/** A block of source code with a file name and copy button. */
export function CodeBlock({ code, title, className, maxHeight = "28rem" }: { code: string; title?: string; className?: string; maxHeight?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border surface", className)}>
      <div className="flex items-center gap-2 border-b border-border py-1 pl-3 pr-1.5">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">{title ?? "code"}</span>
        <CopyButton text={code} label={title ? `Copy ${title}` : "Copy code"} />
      </div>
      <pre className="overflow-auto p-3 font-mono text-[12.5px] leading-relaxed" style={{ maxHeight }} tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
