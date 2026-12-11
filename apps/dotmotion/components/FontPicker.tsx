"use client";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  FONT_CATEGORIES,
  fontsVersion,
  fontValue,
  GOOGLE_FONTS,
  googleFontOf,
  loadGoogleFont,
  onFontsLoaded,
  previewFamily,
  previewGoogleFont,
  type FontCategory,
  type GoogleFont,
} from "../lib/fonts";
import { SIM_FONTS } from "../lib/sim/sources";
import { cx, Label } from "./controls";

/** Re-renders when a Google font finishes loading, so paused drawings redo their letters. */
export function useFontsVersion() {
  return useSyncExternalStore(onFontsLoaded, fontsVersion, () => 0);
}

type Option = { value: string; label: string; google?: GoogleFont };

const BUILT_IN: Option[] = SIM_FONTS.map((f) => ({ value: f.value, label: f.label }));
const GOOGLE: Option[] = GOOGLE_FONTS.map((f) => ({ value: fontValue(f), label: f.family, google: f }));

function labelOf(value: string) {
  return BUILT_IN.find((o) => o.value === value)?.label ?? googleFontOf(value)?.family ?? value.split(",")[0].replace(/["']/g, "");
}

/** Font for text shapes: Dotmotion's built-in families plus a searchable Google Fonts catalogue. */
export function FontPicker({ value, weight, onChange }: { value: string; weight: number; onChange: (font: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FontCategory | "all">("all");
  const [results, setResults] = useState<Record<string, boolean>>({});
  const listId = useId();
  const searchId = useId();
  const current = googleFontOf(value);

  // The chosen Google font loads in the background; say so while it does.
  const key = `${value}@${weight}`;
  const state = !current ? "idle" : !(key in results) ? "loading" : results[key] ? "idle" : "failed";
  useEffect(() => {
    if (!current) return;
    let live = true;
    loadGoogleFont(value, weight).then((ok) => live && setResults((r) => ({ ...r, [`${value}@${weight}`]: ok })));
    return () => {
      live = false;
    };
  }, [value, weight, current]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const google = GOOGLE.filter((o) => (category === "all" || o.google!.category === category) && (!q || o.label.toLowerCase().includes(q)));
    const builtIn = category === "all" ? BUILT_IN.filter((o) => !q || o.label.toLowerCase().includes(q)) : [];
    return { builtIn, google };
  }, [query, category]);

  return (
    <div className="grid gap-1.5">
      <Label>Font</Label>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 cursor-pointer items-center justify-between gap-2 rounded-2xl border border-line bg-panel-2 px-3 text-left text-fg hover:border-fg"
      >
        <span className="truncate text-[15px]" style={{ fontFamily: value }}>
          {labelOf(value)}
        </span>
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted">
          {state === "loading" ? "Loading…" : state === "failed" ? "Offline" : current ? "Google" : "Built in"} {open ? "▴" : "▾"}
        </span>
      </button>
      {state === "failed" ? (
        <p className="text-xs text-muted">Couldn’t reach Google Fonts, so a fallback font is drawn. It loads when you’re back online.</p>
      ) : null}

      {open ? (
        <div id={listId} className="grid gap-2 rounded-2xl border border-line bg-panel-2 p-2">
          <label htmlFor={searchId} className="sr-only">
            Search fonts
          </label>
          <input
            id={searchId}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              const first = shown.builtIn[0] ?? shown.google[0];
              if (e.key === "Enter" && first) {
                onChange(first.value);
                setOpen(false);
              }
            }}
            placeholder={`Search ${GOOGLE.length + BUILT_IN.length} fonts`}
            spellCheck={false}
            className="h-9 rounded-xl border border-line bg-panel px-3 font-mono text-[11px] text-fg outline-none placeholder:text-muted focus:border-fg"
          />
          <div role="radiogroup" aria-label="Font style" className="flex flex-wrap gap-1">
            {FONT_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={category === c.value}
                onClick={() => setCategory(c.value)}
                className={cx(
                  "cursor-pointer rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider",
                  category === c.value ? "bg-fg text-bg" : "text-muted hover:text-fg"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <FontList
            groups={[
              ["Built in", shown.builtIn],
              ["Google Fonts", shown.google],
            ]}
            value={value}
            onPick={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function FontList({ groups, value, onPick }: { groups: [string, Option[]][]; value: string; onPick: (v: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const observer = useRef<IntersectionObserver | null>(null);

  // Each name is drawn in its own font; the letters are fetched only as rows scroll into view.
  useEffect(() => {
    const byEl = new WeakMap<Element, GoogleFont>();
    observer.current = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const f = e.isIntersecting ? byEl.get(e.target) : undefined;
          if (f) {
            previewGoogleFont(f);
            observer.current?.unobserve(e.target);
          }
        }
      },
      { root: root.current, rootMargin: "120px" }
    );
    root.current?.querySelectorAll<HTMLElement>("[data-family]").forEach((el) => {
      const f = GOOGLE_FONTS.find((g) => g.family === el.dataset.family);
      if (f) {
        byEl.set(el, f);
        observer.current?.observe(el);
      }
    });
    return () => observer.current?.disconnect();
  }, [groups]);

  const empty = groups.every(([, list]) => !list.length);
  return (
    <div ref={root} role="listbox" aria-label="Fonts" className="max-h-72 overflow-y-auto pr-1">
      {empty ? <p className="px-2 py-3 font-mono text-[10px] uppercase tracking-wider text-muted">No fonts match</p> : null}
      {groups.map(([title, list]) =>
        list.length ? (
          <div key={title} role="group" aria-label={title} className="grid gap-px pb-2">
            <div className="px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">{title}</div>
            {list.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === value}
                data-family={o.google?.family}
                onClick={() => onPick(o.value)}
                className={cx(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left",
                  o.value === value ? "bg-fg text-bg" : "text-fg hover:bg-panel"
                )}
              >
                <span className="truncate text-[17px] leading-tight" style={{ fontFamily: o.google ? previewFamily(o.google) : o.value }}>
                  {o.label}
                </span>
                {o.google ? (
                  <span className={cx("shrink-0 font-mono text-[9px] uppercase tracking-wider", o.value === value ? "text-bg/60" : "text-muted")}>
                    {o.google.category}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null
      )}
    </div>
  );
}
