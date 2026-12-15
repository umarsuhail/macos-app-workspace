/**
 * Breadcrumb — where a page sits in the hierarchy.
 *
 *   import Link from "next/link";
 *   <Breadcrumb linkAs={Link} items={[{ label: "Home", href: "/" }, { label: "Docs", href: "/docs" }, { label: "Button" }]} />
 */
import * as React from "react";
import { cn } from "./utils";

export type BreadcrumbItem = { label: React.ReactNode; href?: string; icon?: React.ReactNode };

export type BreadcrumbProps = {
  items: BreadcrumbItem[];
  /** "chevron" (default), "slash" or "dot". */
  separator?: "chevron" | "slash" | "dot";
  /** Collapse the middle into "…" when there are more items than this. */
  maxItems?: number;
  /** The link component, e.g. Next.js Link. Default <a>. */
  linkAs?: React.ElementType;
  className?: string;
};

function Separator({ kind }: { kind: NonNullable<BreadcrumbProps["separator"]> }) {
  if (kind === "slash") return <span className="text-muted-foreground/50">/</span>;
  if (kind === "dot") return <span className="size-1 rounded-full bg-muted-foreground/50" />;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 text-muted-foreground/60">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function Breadcrumb({ items, separator = "chevron", maxItems, linkAs: LinkComp = "a", className }: BreadcrumbProps) {
  let shown: (BreadcrumbItem | "…")[] = items;
  if (maxItems && items.length > maxItems && maxItems >= 2) shown = [items[0], "…", ...items.slice(items.length - (maxItems - 1))];
  return (
    <nav aria-label="Breadcrumb" data-slot="breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {shown.map((item, i) => {
          const last = i === shown.length - 1;
          return (
            <li key={i} className="inline-flex items-center gap-1.5">
              {item === "…" ? (
                <span aria-label="More pages">…</span>
              ) : last || !item.href ? (
                <span aria-current={last ? "page" : undefined} className={cn("inline-flex items-center gap-1.5 [&_svg]:size-3.5", last && "font-medium text-foreground")}>
                  {item.icon}
                  {item.label}
                </span>
              ) : (
                <LinkComp href={item.href} className="inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5">
                  {item.icon}
                  {item.label}
                </LinkComp>
              )}
              {!last ? (
                <span aria-hidden="true" className="inline-flex items-center">
                  <Separator kind={separator} />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
