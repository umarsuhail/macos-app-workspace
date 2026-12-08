"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { m } from "motion/react";
import { RotateCcw, X } from "lucide-react";
import { AppIcon, appsById } from "@/lib/app-registry";

const RECENTS_KEY = "usos-recent-apps", MAX_RECENTS = 3, EDGE_GAP = 8;

// Saved ids can outlive an app folder, so only keep the ones that still exist.
function loadRecents(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECENTS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(id => typeof id === "string" && Object.hasOwn(appsById, id)).slice(0, MAX_RECENTS) : [];
  } catch { return []; }
}

export function useRecentApps() {
  const [recents, setRecents] = useState<string[]>([]);
  useEffect(() => {
    const restore = () => setRecents(loadRecents());
    restore();
  }, []);
  function remember(id: string) {
    const next = [id, ...recents.filter(item => item !== id)].slice(0, MAX_RECENTS);
    setRecents(next);
    try { localStorage.setItem(RECENTS_KEY, JSON.stringify(next)); } catch { /* Recents still work for this session. */ }
  }
  return { recents, remember };
}

// Text fields and selected text keep the browser's menu for copy, paste and spelling.
// Modal dialogs sit in the top layer, above anything the desktop can draw.
export function wantsNativeMenu(target: Element) {
  if (target.closest("input, textarea, select, [contenteditable], dialog")) return true;
  const selection = window.getSelection();
  return !!selection && !selection.isCollapsed && selection.containsNode(target, true);
}

type PopupMenuProps = {
  x: number;
  y: number;
  still: boolean;
  label: string;
  // The button that toggles this menu: pressing it must not also count as an outside press.
  trigger?: RefObject<HTMLElement | null>;
  onDismiss: () => void;
  children: ReactNode;
};

// Positioning, dismissal and keyboard handling shared by every desktop menu.
export function PopupMenu({ x, y, still, label, trigger, onDismiss, children }: PopupMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = menu.current;
    if (!el) return;
    // Open from the pointer, flipping to the other side when it would run off screen.
    const left = x + el.offsetWidth > window.innerWidth - EDGE_GAP ? x - el.offsetWidth : x;
    const top = y + el.offsetHeight > window.innerHeight - EDGE_GAP ? y - el.offsetHeight : y;
    el.style.left = `${Math.max(EDGE_GAP, left)}px`;
    el.style.top = `${Math.max(EDGE_GAP, top)}px`;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    // Capture phase, so apps that stop pointer events can't leave the menu stuck open.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !trigger?.current?.contains(target)) onDismiss();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("blur", onDismiss);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("blur", onDismiss);
    };
  }, [onDismiss, trigger]);

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      returnFocus.current?.focus({ preventScroll: true });
      onDismiss();
      return;
    }
    const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const targets: Record<string, number> = { ArrowDown: (index + 1) % items.length, ArrowUp: index <= 0 ? items.length - 1 : index - 1, Home: 0, End: items.length - 1 };
    if (event.key in targets) { event.preventDefault(); items[targets[event.key]]?.focus(); }
  }

  return (
    <m.div ref={menu} className="context-menu glass" role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }}
      initial={{ opacity: 0, scale: still ? 1 : .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: still ? 0 : .1 } }} transition={{ duration: still ? 0 : .12, ease: [.16, 1, .3, 1] }}>
      {children}
    </m.div>
  );
}

type DesktopMenuProps = {
  x: number;
  y: number;
  still: boolean;
  recents: string[];
  hasWindows: boolean;
  onOpenApp: (id: string) => void;
  onCloseAll: () => void;
  onRestart: () => void;
  onDismiss: () => void;
};

export function DesktopMenu({ x, y, still, recents, hasWindows, onOpenApp, onCloseAll, onRestart, onDismiss }: DesktopMenuProps) {
  const choose = (action: () => void) => () => { onDismiss(); action(); };
  return (
    <PopupMenu x={x} y={y} still={still} label="Workspace menu" onDismiss={onDismiss}>
      <button role="menuitem" disabled={!hasWindows} onClick={choose(onCloseAll)}><X size={14} /><span>Close All Windows</span></button>
      <button role="menuitem" onClick={choose(onRestart)}><RotateCcw size={14} /><span>Restart Workspace</span></button>
      <hr />
      <div role="group" aria-label="Recent apps">
        <div className="context-menu-label" aria-hidden="true">Recent</div>
        {recents.length
          ? recents.map(id => <button key={id} role="menuitem" onClick={choose(() => onOpenApp(id))}><AppIcon app={appsById[id]} /><span>{appsById[id].name}</span></button>)
          : <div className="context-menu-empty">No recent apps</div>}
      </div>
    </PopupMenu>
  );
}
