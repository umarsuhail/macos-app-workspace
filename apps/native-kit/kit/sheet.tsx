"use client";
/**
 * Sheet — a panel that slides in from an edge: side navigation, filters,
 * carts, details. Built on the native <dialog>, like Dialog: focus trapping,
 * Esc to close and the backdrop come for free.
 *
 *   <Sheet open={open} onOpenChange={setOpen} side="right" title="Filters">…</Sheet>
 */
import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

const sides = {
  right: "inset-y-0 right-0 left-auto h-dvh w-[min(26rem,100vw)] rounded-l-2xl border-l open:animate-sheet-right",
  left: "inset-y-0 left-0 right-auto h-dvh w-[min(26rem,100vw)] rounded-r-2xl border-r open:animate-sheet-left",
  bottom: "inset-x-0 bottom-0 top-auto max-h-[85dvh] w-full rounded-t-2xl border-t open:animate-sheet-bottom",
  top: "inset-x-0 top-0 bottom-auto max-h-[85dvh] w-full rounded-b-2xl border-b open:animate-sheet-top",
};

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: keyof typeof sides;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Close with Esc or by clicking outside. Default true. */
  dismissable?: boolean;
  material?: Material;
  className?: string;
};

export function Sheet({
  open,
  onOpenChange,
  side = "right",
  title,
  description,
  children,
  footer,
  dismissable = true,
  material,
  className,
}: SheetProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const vertical = side === "bottom" || side === "top";

  return (
    <dialog
      ref={ref}
      data-slot="sheet"
      data-side={side}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissable) onOpenChange(false);
      }}
      onClose={() => {
        if (open) onOpenChange(false);
      }}
      onClick={(e) => {
        if (dismissable && e.target === e.currentTarget) onOpenChange(false);
      }}
      className={cn(
        "surface fixed m-0 max-h-none max-w-none overflow-hidden p-0 text-foreground shadow-2xl",
        "backdrop:bg-black/45 backdrop:backdrop-blur-sm open:flex open:flex-col",
        sides[side],
        materialClass(material),
        className
      )}
    >
      {vertical ? <div aria-hidden="true" className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-muted-foreground/30" /> : null}
      <div className="flex items-start gap-4 px-6 pb-2 pt-5">
        {title || description ? (
          <div className="grid flex-1 gap-1.5">
            {title ? (
              <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p id={descId} className="text-sm text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <button
          type="button"
          aria-label="Close"
          onClick={() => onOpenChange(false)}
          className="-mr-2 -mt-1 inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-4">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
      {footer ? <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4 @2xl:flex-row @2xl:justify-end">{footer}</div> : null}
    </dialog>
  );
}
