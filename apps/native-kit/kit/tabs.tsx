"use client";
/**
 * Tabs with a sliding indicator. Variants:
 *   default — segmented, the active tab lifts out of a muted track
 *   underline — a line slides under the active tab
 *   pills — the active tab fills with the primary color
 *   gradient — the active tab fills with the theme gradient
 */
import * as React from "react";
import { cn } from "./utils";

export type TabsVariant = "default" | "underline" | "pills" | "gradient";

type TabsCtx = { value: string; setValue: (v: string) => void; baseId: string; variant: TabsVariant };
const TabsContext = React.createContext<TabsCtx | null>(null);

function useTabs() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("Tabs components must be used inside <Tabs>");
  return ctx;
}

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export type TabsProps = Omit<React.ComponentProps<"div">, "defaultValue"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
};

export function Tabs({ value, defaultValue = "", onValueChange, variant = "default", className, ...props }: TabsProps) {
  const [inner, setInner] = React.useState(defaultValue);
  const baseId = React.useId();
  const current = value ?? inner;
  const setValue = React.useCallback(
    (v: string) => {
      if (value === undefined) setInner(v);
      onValueChange?.(v);
    },
    [value, onValueChange]
  );
  return (
    <TabsContext.Provider value={{ value: current, setValue, baseId, variant }}>
      <div data-slot="tabs" data-variant={variant} className={cn("flex flex-col gap-3", className)} {...props} />
    </TabsContext.Provider>
  );
}

const listStyles: Record<TabsVariant, string> = {
  default: "surface-muted h-10 rounded-lg p-1",
  underline: "h-10 gap-1 rounded-none border-b border-border",
  pills: "h-10 gap-1 p-1",
  gradient: "surface-muted h-10 rounded-full p-1",
};

const indicatorStyles: Record<TabsVariant, string> = {
  default: "top-0 rounded-md surface-control shadow-sm ring-1 ring-black/5 dark:ring-white/10",
  underline: "-bottom-px h-0.5 rounded-full bg-gradient",
  pills: "top-0 rounded-full bg-primary shadow-sm",
  gradient: "top-0 rounded-full bg-gradient glow-sm",
};

const activeText: Record<TabsVariant, string> = {
  default: "text-foreground",
  underline: "text-foreground",
  pills: "text-primary-foreground",
  gradient: "text-gradient-foreground",
};

/** Arrow keys, Home and End move between tabs. */
export function TabsList({ className, onKeyDown, children, ...props }: React.ComponentProps<"div">) {
  const tabs = useTabs();
  const variant = tabs.variant;
  const listRef = React.useRef<HTMLDivElement>(null);
  const indicatorRef = React.useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const list = listRef.current;
    const bar = indicatorRef.current;
    if (!list || !bar) return;
    const place = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active) {
        bar.style.opacity = "0";
        return;
      }
      bar.style.width = `${active.offsetWidth}px`;
      if (variant === "underline") bar.style.transform = `translateX(${active.offsetLeft}px)`;
      else {
        bar.style.height = `${active.offsetHeight}px`;
        bar.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      }
      bar.style.opacity = "1";
    };
    place();
    // Slide only after the first placement, so it doesn't fly in from the left on load
    const id = requestAnimationFrame(() => list.setAttribute("data-ready", ""));
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [tabs.value, variant]);

  return (
    <div
      ref={listRef}
      data-slot="tabs-list"
      role="tablist"
      onKeyDown={(e) => {
        onKeyDown?.(e);
        const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        if (i < 0) return;
        const n = items.length;
        const next =
          e.key === "ArrowRight" ? (i + 1) % n
          : e.key === "ArrowLeft" ? (i - 1 + n) % n
          : e.key === "Home" ? 0
          : e.key === "End" ? n - 1
          : -1;
        if (next < 0) return;
        e.preventDefault();
        items[next].focus();
        items[next].click();
      }}
      className={cn(
        "group/tabs relative inline-flex w-fit max-w-full items-center text-muted-foreground",
        listStyles[tabs.variant],
        className
      )}
      {...props}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 opacity-0 group-data-[ready]/tabs:transition-[transform,width] group-data-[ready]/tabs:duration-300 group-data-[ready]/tabs:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          indicatorStyles[tabs.variant]
        )}
      />
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "value"> & { value: string }) {
  const tabs = useTabs();
  const active = tabs.value === value;
  return (
    <button
      data-slot="tabs-trigger"
      type="button"
      role="tab"
      id={`${tabs.baseId}-tab-${value}`}
      aria-controls={`${tabs.baseId}-panel-${value}`}
      aria-selected={active}
      data-state={active ? "active" : "inactive"}
      tabIndex={active ? 0 : -1}
      onClick={() => tabs.setValue(value)}
      className={cn(
        "relative z-10 inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-200 [&_svg]:size-4",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        tabs.variant === "underline" && "h-full rounded-none px-2.5",
        (tabs.variant === "pills" || tabs.variant === "gradient") && "rounded-full px-4",
        active ? activeText[tabs.variant] : "hover:text-foreground",
        className
      )}
      {...props}
    />
  );
}

export function TabsContent({ value, className, ...props }: React.ComponentProps<"div"> & { value: string }) {
  const tabs = useTabs();
  if (tabs.value !== value) return null;
  return (
    <div
      data-slot="tabs-content"
      role="tabpanel"
      id={`${tabs.baseId}-panel-${value}`}
      aria-labelledby={`${tabs.baseId}-tab-${value}`}
      tabIndex={0}
      className={cn("focus-visible:outline-none", className)}
      {...props}
    />
  );
}
