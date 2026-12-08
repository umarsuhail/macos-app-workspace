"use client";
import * as React from "react";
import { cn } from "./utils";

const variants = {
  default: "surface text-foreground",
  destructive: "border-destructive bg-destructive text-destructive-foreground",
  success: "border-success bg-success text-success-foreground",
};

export type ToastOptions = {
  title: React.ReactNode;
  description?: React.ReactNode;
  variant?: keyof typeof variants;
  /** Milliseconds before it hides. Default 4000. */
  duration?: number;
};

type ToastItem = ToastOptions & { id: number };
type ToastCtx = { toast: (options: ToastOptions) => void; dismiss: (id: number) => void };

const ToastContext = React.createContext<ToastCtx | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export function ToastProvider({
  children,
  position = "bottom-right",
}: {
  children: React.ReactNode;
  position?: "bottom-right" | "bottom-center" | "top-right" | "top-center";
}) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const nextId = React.useRef(0);

  const dismiss = React.useCallback((id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const toast = React.useCallback((options: ToastOptions) => {
    const id = ++nextId.current;
    setItems((prev) => [...prev.slice(-2), { ...options, id }]); // at most three
  }, []);

  const value = React.useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className={cn(
          "pointer-events-none fixed inset-x-0 z-[100] flex flex-col gap-2 p-4",
          position.startsWith("top") ? "top-0" : "bottom-0",
          position.endsWith("center") ? "items-center" : "items-center @2xl:items-end"
        )}
      >
        {items.map((item) => (
          <ToastView key={item.id} item={item} onDismiss={() => dismiss(item.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const dismissRef = React.useRef(onDismiss);
  React.useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  React.useEffect(() => {
    const t = setTimeout(() => dismissRef.current(), item.duration ?? 4000);
    return () => clearTimeout(t);
  }, [item.duration]);

  return (
    <div
      role="status"
      data-slot="toast"
      className={cn(
        "pointer-events-auto relative grid w-full max-w-sm animate-toast-in gap-1 rounded-xl border p-4 pr-10 shadow-lg",
        variants[item.variant ?? "default"]
      )}
    >
      <div className="text-sm font-semibold">{item.title}</div>
      {item.description ? <div className="text-sm opacity-90">{item.description}</div> : null}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="absolute right-2 top-2 cursor-pointer rounded-sm p-1 opacity-60 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
