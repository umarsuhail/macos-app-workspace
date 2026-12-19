"use client";
import { useId } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
      {children}
    </label>
  );
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-line px-4 py-4 first:border-t-0">
      <div className="flex items-center justify-between">
        <h3 className="font-dot text-[15px] font-bold uppercase tracking-wide text-fg">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="font-mono text-[11px] tabular-nums text-fg">
          {Number.isInteger(step) ? value : value.toFixed(step < 0.1 ? 2 : 1)}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="dm-range"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
    </div>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2 rounded-full border border-line bg-panel-2 py-1 pl-1 pr-3">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="size-6 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 [&::-moz-color-swatch]:rounded-full [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
        />
        <input
          aria-label={`${label} hex`}
          value={value}
          onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && onChange(e.target.value)}
          className="w-[70px] bg-transparent font-mono text-[11px] uppercase text-fg outline-none"
          maxLength={7}
          spellCheck={false}
        />
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl border border-line bg-panel-2 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cx(
              "flex-1 cursor-pointer whitespace-nowrap rounded-xl px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors",
              value === o.value ? "bg-fg text-bg" : "text-muted hover:text-fg"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between">
      <Label htmlFor={id}>{label}</Label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors",
          checked ? "border-accent bg-accent" : "border-line bg-panel-2"
        )}
      >
        <span
          className={cx(
            "absolute left-0 top-0.5 size-[18px] rounded-full transition-transform",
            checked ? "translate-x-[22px] bg-white" : "translate-x-0.5 bg-muted"
          )}
        />
      </button>
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-2xl border border-line bg-panel-2 px-3 font-mono text-sm uppercase text-fg outline-none focus:border-fg"
      />
    </div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
        className="h-10 rounded-2xl border border-line bg-panel-2 px-3 font-mono text-sm tabular-nums text-fg outline-none focus:border-fg"
      />
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  active,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-colors disabled:cursor-default disabled:opacity-30",
        active ? "bg-fg text-bg" : "text-muted hover:bg-panel-2 hover:text-fg"
      )}
    >
      {children}
    </button>
  );
}

/* Minimal line icons */
const I = (d: React.ReactNode) =>
  function Icon() {
    return (
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {d}
      </svg>
    );
  };
export const Icons = {
  Eye: I(<><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" /><circle cx="8" cy="8" r="1.8" /></>),
  EyeOff: I(<><path d="M2 2l12 12M6.5 4c.5-.2 1-.3 1.5-.3 4 0 6.5 4.3 6.5 4.3s-.6 1.1-1.7 2.2M4.3 5.4C2.6 6.6 1.5 8 1.5 8s2.5 4.5 6.5 4.5c1 0 1.8-.2 2.6-.6" /></>),
  Up: I(<path d="M4 10l4-4 4 4" />),
  Down: I(<path d="M4 6l4 4 4-4" />),
  Copy: I(<><rect x="5" y="5" width="8.5" height="8.5" rx="2" /><path d="M3 10.5V4a1.5 1.5 0 0 1 1.5-1.5H11" /></>),
  Trash: I(<><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></>),
  Play: I(<path d="M5 3.5v9l7-4.5-7-4.5z" fill="currentColor" />),
  Pause: I(<><path d="M5.5 3.5v9M10.5 3.5v9" strokeWidth="2.2" /></>),
  Plus: I(<path d="M8 3v10M3 8h10" />),
  Check: I(<path d="M3.5 8.5l3 3 6-7" />),
  Download: I(<><path d="M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10" /></>),
  Link: I(<><path d="M6.5 9.5l3-3M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1" /></>),
  X: I(<path d="M4 4l8 8M12 4l-8 8" />),
  Undo: I(<><path d="M5.5 3.5L2.5 6.5l3 3" /><path d="M2.5 6.5h7a4 4 0 010 8H7" /></>),
  Redo: I(<><path d="M10.5 3.5l3 3-3 3" /><path d="M13.5 6.5h-7a4 4 0 000 8H9" /></>),
  Save: I(<><path d="M3 2.5h8l2.5 2.5v8.5H3z" /><path d="M5.5 2.5v3.5h5V2.5M5 13.5V9.5h6v4" /></>),
  Open: I(<><path d="M2 4.5V13h11V6.5H8L6.5 4.5z" /><path d="M8 11.5V8M6.5 9.5L8 8l1.5 1.5" /></>),
  Keyboard: I(<><rect x="1.5" y="4" width="13" height="8" rx="1.5" /><path d="M4 7h1M7 7h1M10 7h1M5 9.5h6" /></>),
};
