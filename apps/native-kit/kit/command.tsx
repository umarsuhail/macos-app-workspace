"use client";
/**
 * Command — a searchable list of actions, like ⌘K in Linear, Raycast or Vercel.
 * Use <Command> inline, or <CommandDialog> as a palette over the page with
 * useCommandShortcut() binding ⌘K / Ctrl+K.
 *
 *   const [open, setOpen] = useState(false);
 *   useCommandShortcut(() => setOpen(true));
 *   <CommandDialog open={open} onOpenChange={setOpen} groups={[{ heading: "Pages", items: [...] }]} />
 */
import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

export type CommandItem = {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  /** Shown on the right, e.g. "⌘N". */
  shortcut?: string;
  /** Extra words that should find this item. */
  keywords?: string[];
  disabled?: boolean;
  onSelect?: () => void;
};

export type CommandGroup = { heading: string; items: CommandItem[] };

function score(item: CommandItem, q: string) {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  if (label.startsWith(q)) return 3;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 2.5;
  if (label.includes(q)) return 2;
  if (item.keywords?.some((k) => k.toLowerCase().includes(q))) return 1.5;
  if (item.description?.toLowerCase().includes(q)) return 1;
  return 0;
}

export type CommandProps = {
  groups: CommandGroup[];
  placeholder?: string;
  /** Shown when nothing matches. */
  emptyText?: React.ReactNode;
  /** Called after an item's own onSelect. */
  onSelect?: (item: CommandItem) => void;
  autoFocus?: boolean;
  className?: string;
  /** Max height of the list. Default 20rem. */
  listHeight?: string;
};

export function Command({
  groups,
  placeholder = "Type a command or search…",
  emptyText = "No results.",
  onSelect,
  autoFocus,
  className,
  listHeight = "20rem",
}: CommandProps) {
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);
  const baseId = React.useId();

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .map((g) => {
        const scored = g.items
          .map((item) => ({ item, s: score(item, q) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s);
        return { heading: g.heading, best: scored[0]?.s ?? 0, items: scored.map((x) => x.item) };
      })
      .filter((g) => g.items.length)
      // Best matches first: a group with an exact hit beats one that only matched a description
      .sort((a, b) => (q ? b.best - a.best : 0));
  }, [groups, query]);
  const flat = visible.flatMap((g) => g.items);
  const current = flat[Math.min(active, flat.length - 1)];

  React.useEffect(() => {
    listRef.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  const pick = (item?: CommandItem) => {
    if (!item || item.disabled) return;
    item.onSelect?.();
    onSelect?.(item);
  };

  const optionId = (item: CommandItem) => `${baseId}-${item.id}`;

  return (
    <div data-slot="command" className={cn("flex flex-col overflow-hidden text-foreground", className)}>
      <div className="flex items-center gap-3 border-b border-border px-4">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-4 shrink-0 text-muted-foreground">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={`${baseId}-list`}
          aria-activedescendant={current ? optionId(current) : undefined}
          aria-autocomplete="list"
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(flat.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(current);
            }
          }}
          className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
      </div>
      <div ref={listRef} id={`${baseId}-list`} role="listbox" className="overflow-y-auto p-1.5" style={{ maxHeight: listHeight }}>
        {flat.length === 0 ? <div className="py-10 text-center text-sm text-muted-foreground">{emptyText}</div> : null}
        {visible.map((g) => (
          <div key={g.heading} role="group" aria-label={g.heading} className="pb-1">
            <div className="px-2.5 pb-1 pt-2 text-xs font-medium text-muted-foreground">{g.heading}</div>
            {g.items.map((item) => {
              const isActive = item === current;
              return (
                <div
                  key={item.id}
                  id={optionId(item)}
                  role="option"
                  aria-selected={isActive}
                  aria-disabled={item.disabled || undefined}
                  data-active={isActive || undefined}
                  onPointerMove={() => !isActive && setActive(flat.indexOf(item))}
                  onClick={() => pick(item)}
                  className={cn(
                    "flex cursor-pointer select-none items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors [&_svg]:size-4 [&_svg]:shrink-0",
                    "aria-disabled:pointer-events-none aria-disabled:opacity-50",
                    isActive ? "bg-accent text-accent-foreground" : "text-foreground"
                  )}
                >
                  {item.icon ? <span className={cn("flex text-muted-foreground", isActive && "text-accent-foreground")}>{item.icon}</span> : null}
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate">{item.label}</span>
                    {item.description ? <span className="truncate text-xs text-muted-foreground">{item.description}</span> : null}
                  </span>
                  {item.shortcut ? <span className="text-xs tracking-widest text-muted-foreground">{item.shortcut}</span> : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
        <span>
          <kbd className="font-sans">↑↓</kbd> to move
        </span>
        <span>
          <kbd className="font-sans">↵</kbd> to select
        </span>
        <span className="ml-auto">
          <kbd className="font-sans">esc</kbd> to close
        </span>
      </div>
    </div>
  );
}

export type CommandDialogProps = CommandProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  material?: Material;
  /** Accessible name for the palette. Default "Command menu". */
  label?: string;
};

export function CommandDialog({ open, onOpenChange, material, label = "Command menu", className, onSelect, ...props }: CommandDialogProps) {
  const ref = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => open && onOpenChange(false)}
      onClick={(e) => e.target === e.currentTarget && onOpenChange(false)}
      className={cn(
        "surface mx-auto mb-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-2xl border p-0 shadow-2xl",
        "backdrop:bg-black/40 backdrop:backdrop-blur-sm open:animate-pop-in",
        materialClass(material),
        className
      )}
    >
      {open ? (
        <Command
          autoFocus
          {...props}
          onSelect={(item) => {
            onSelect?.(item);
            onOpenChange(false);
          }}
        />
      ) : null}
    </dialog>
  );
}

/** Calls `onOpen` on ⌘K (Mac) or Ctrl+K. Pass another key to change it. */
export function useCommandShortcut(onOpen: () => void, key = "k") {
  const latest = React.useRef(onOpen);
  React.useEffect(() => {
    latest.current = onOpen;
  });
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === key && (e.metaKey || e.ctrlKey) && !e.altKey) {
        e.preventDefault();
        latest.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key]);
}
