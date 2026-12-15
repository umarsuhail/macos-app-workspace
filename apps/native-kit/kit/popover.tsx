"use client";
/**
 * Popover — a floating panel anchored to its trigger, built on the browser's
 * Popover API. It opens in the top layer (never clipped by overflow or z-index),
 * closes on outside click and Esc, returns focus to the trigger, and the trigger
 * toggles it without any JavaScript of yours.
 *
 *   <Popover>
 *     <PopoverTrigger className={buttonVariants({ variant: "outline" })}>Open</PopoverTrigger>
 *     <PopoverContent side="bottom" align="start">…</PopoverContent>
 *   </Popover>
 *
 * Tooltip, DropdownMenu and Select are built on it.
 */
import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

export type Side = "top" | "bottom" | "left" | "right";
export type Align = "start" | "center" | "end";

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

/** Places `floating` next to `anchor` (viewport coordinates), flipping and clamping so it stays on screen. */
export function placeFloating(anchor: DOMRect, floating: HTMLElement, side: Side = "bottom", align: Align = "center", offset = 8) {
  const w = floating.offsetWidth;
  const h = floating.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const room = { top: anchor.top, bottom: vh - anchor.bottom, left: anchor.left, right: vw - anchor.right };
  const need = (side === "top" || side === "bottom" ? h : w) + offset;
  const s: Side = room[side] < need && room[opposite[side]] > room[side] ? opposite[side] : side;
  let x: number;
  let y: number;
  if (s === "top" || s === "bottom") {
    y = s === "bottom" ? anchor.bottom + offset : anchor.top - h - offset;
    x = align === "start" ? anchor.left : align === "end" ? anchor.right - w : anchor.left + anchor.width / 2 - w / 2;
  } else {
    x = s === "right" ? anchor.right + offset : anchor.left - w - offset;
    y = align === "start" ? anchor.top : align === "end" ? anchor.bottom - h : anchor.top + anchor.height / 2 - h / 2;
  }
  floating.style.left = `${Math.round(Math.min(Math.max(pad, x), vw - w - pad))}px`;
  floating.style.top = `${Math.round(Math.min(Math.max(pad, y), vh - h - pad))}px`;
  floating.dataset.side = s;
  return s;
}

type PopoverCtx = { id: string; open: boolean; setOpen: (open: boolean) => void };
type PopoverRefs = {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
};
const PopoverContext = React.createContext<PopoverCtx | null>(null);
const PopoverRefsContext = React.createContext<PopoverRefs | null>(null);

function usePopoverCtx() {
  const ctx = React.useContext(PopoverContext);
  const refs = React.useContext(PopoverRefsContext);
  if (!ctx || !refs) throw new Error("Popover parts must be used inside <Popover>");
  return [ctx, refs] as const;
}

/** Inside a popover: whether it's open, and functions to close or show it. */
export function usePopover() {
  const [ctx, refs] = usePopoverCtx();
  const { contentRef } = refs;
  return {
    open: ctx.open,
    close: () => contentRef.current?.hidePopover(),
    show: () => contentRef.current?.showPopover(),
  };
}

export type PopoverProps = {
  /** Control it yourself; leave both out to let the trigger toggle it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

export function Popover({ open: openProp, defaultOpen = false, onOpenChange, children }: PopoverProps) {
  const id = React.useId();
  const [inner, setInner] = React.useState(defaultOpen);
  const open = openProp ?? inner;
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const setOpen = React.useCallback(
    (next: boolean) => {
      setInner(next);
      onOpenChange?.(next);
    },
    [onOpenChange]
  );

  React.useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const showing = el.matches(":popover-open");
    if (open && !showing) el.showPopover();
    else if (!open && showing) el.hidePopover();
  }, [open]);

  const refs = React.useMemo(() => ({ triggerRef, contentRef }), []);
  return (
    <PopoverContext.Provider value={{ id, open, setOpen }}>
      <PopoverRefsContext.Provider value={refs}>{children}</PopoverRefsContext.Provider>
    </PopoverContext.Provider>
  );
}

export function PopoverTrigger({ className, ...props }: React.ComponentProps<"button">) {
  const [ctx, { triggerRef }] = usePopoverCtx();
  return (
    <button
      ref={triggerRef}
      type="button"
      data-slot="popover-trigger"
      popoverTarget={ctx.id}
      aria-expanded={ctx.open}
      aria-controls={ctx.id}
      aria-haspopup="dialog"
      data-state={ctx.open ? "open" : "closed"}
      className={cn("cursor-pointer", className)}
      {...props}
    />
  );
}

export type PopoverContentProps = React.ComponentProps<"div"> & {
  side?: Side;
  align?: Align;
  /** Gap between trigger and panel, in px. */
  offset?: number;
  /** At least as wide as the trigger (menus and selects). */
  matchWidth?: boolean;
  /** CSS selector of the element to focus when it opens. */
  initialFocus?: string;
  material?: Material;
};

export function PopoverContent({
  side = "bottom",
  align = "center",
  offset = 8,
  matchWidth = false,
  initialFocus,
  material,
  className,
  children,
  ...props
}: PopoverContentProps) {
  const [ctx, { triggerRef, contentRef }] = usePopoverCtx();
  const { setOpen } = ctx;

  React.useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const place = () => {
      const anchor = triggerRef.current;
      if (!anchor) return;
      if (matchWidth) el.style.minWidth = `${anchor.offsetWidth}px`;
      placeFloating(anchor.getBoundingClientRect(), el, side, align, offset);
    };
    const onBefore = (e: Event) => {
      // Hide for the frame between opening and being placed
      if ((e as ToggleEvent).newState === "open") el.style.visibility = "hidden";
    };
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (!isOpen) return;
      place();
      el.style.visibility = "";
      if (initialFocus) el.querySelector<HTMLElement>(initialFocus)?.focus();
    };
    const onMove = () => {
      if (el.matches(":popover-open")) place();
    };
    el.addEventListener("beforetoggle", onBefore);
    el.addEventListener("toggle", onToggle);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      el.removeEventListener("beforetoggle", onBefore);
      el.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [side, align, offset, matchWidth, initialFocus, setOpen, triggerRef, contentRef]);

  return (
    <div
      ref={contentRef}
      id={ctx.id}
      popover="auto"
      role="dialog"
      data-slot="popover-content"
      className={cn(
        "surface inset-auto m-0 max-h-[min(24rem,calc(100vh-2rem))] overflow-auto rounded-xl border p-4 text-foreground shadow-xl outline-none [&:not(:popover-open)]:hidden",
        "[&:popover-open]:animate-pop-in data-[side=bottom]:[--nk-pop-y:-4px] data-[side=left]:[--nk-pop-y:0px] data-[side=right]:[--nk-pop-y:0px]",
        materialClass(material),
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
