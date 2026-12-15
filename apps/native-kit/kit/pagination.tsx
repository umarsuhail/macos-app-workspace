"use client";
/**
 * Pagination — page numbers with previous/next and "…" for long ranges.
 *
 *   <Pagination page={page} totalPages={20} onPageChange={setPage} variant="gradient" />
 */
import * as React from "react";
import { cn } from "./utils";

const activeStyles = {
  default: "bg-primary text-primary-foreground shadow-sm",
  gradient: "bg-gradient text-gradient-foreground glow-sm",
  outline: "border border-primary text-foreground",
  soft: "bg-primary/10 text-primary dark:bg-primary/20",
};

function pages(page: number, total: number, siblings: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  const start = Math.max(2, page - siblings);
  const end = Math.min(total - 1, page + siblings);
  out.push(1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("…");
  if (total > 1) out.push(total);
  return out;
}

export type PaginationProps = {
  /** Current page, starting at 1. */
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Pages shown on each side of the current one. Default 1. */
  siblings?: number;
  variant?: keyof typeof activeStyles;
  className?: string;
};

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

export function Pagination({ page, totalPages, onPageChange, siblings = 1, variant = "default", className }: PaginationProps) {
  const btn =
    "inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav aria-label="Pagination" data-slot="pagination" className={cn("flex items-center gap-1", className)}>
      <button type="button" className={cn(btn, "hover:bg-accent")} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
        <Arrow dir="left" />
        <span className="hidden @2xl:inline">Previous</span>
      </button>
      {pages(page, totalPages, siblings).map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="inline-flex size-9 items-center justify-center text-muted-foreground">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? "page" : undefined}
            aria-label={`Page ${p}`}
            onClick={() => onPageChange(p)}
            className={cn(btn, "tabular-nums", p === page ? activeStyles[variant] : "text-muted-foreground hover:bg-accent hover:text-foreground")}
          >
            {p}
          </button>
        )
      )}
      <button type="button" className={cn(btn, "hover:bg-accent")} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
        <span className="hidden @2xl:inline">Next</span>
        <Arrow dir="right" />
      </button>
    </nav>
  );
}
