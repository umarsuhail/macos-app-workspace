"use client";
/**
 * NumberTicker — counts up to a number when it scrolls into view, and animates
 * between values when it changes. Screen readers get the final number.
 *
 *   <NumberTicker value={18420} />
 *   <NumberTicker value={4.9} decimals={1} suffix="★" />
 *   <NumberTicker value={48210} format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />
 */
import * as React from "react";
import { cn } from "./utils";

export type NumberTickerProps = {
  value: number;
  /** Starting number for the first count. Default 0. */
  from?: number;
  /** Seconds. Default 1.6. */
  duration?: number;
  decimals?: number;
  /** Intl.NumberFormat options (currency, percent, compact…). */
  format?: Intl.NumberFormatOptions;
  locale?: string;
  prefix?: string;
  suffix?: string;
  /** Wait until it's on screen. Default true. */
  startOnView?: boolean;
  className?: string;
};

export function NumberTicker({
  value,
  from = 0,
  duration = 1.6,
  decimals = 0,
  format,
  locale,
  prefix = "",
  suffix = "",
  startOnView = true,
  className,
}: NumberTickerProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const shown = React.useRef(from);
  const fmt = React.useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, ...format }),
    [locale, decimals, format]
  );
  const text = (n: number) => `${prefix}${fmt.format(n)}${suffix}`;

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const run = () => {
      const start = shown.current;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || start === value) {
        shown.current = value;
        el.textContent = `${prefix}${fmt.format(value)}${suffix}`;
        return;
      }
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / (duration * 1000));
        const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        shown.current = start + (value - start) * eased;
        el.textContent = `${prefix}${fmt.format(shown.current)}${suffix}`;
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (!startOnView) {
      run();
      return () => cancelAnimationFrame(raf);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration, fmt, prefix, suffix, startOnView]);

  return (
    <span data-slot="number-ticker" className={cn("tabular-nums", className)}>
      <span ref={ref} aria-hidden="true">
        {text(from)}
      </span>
      <span className="sr-only">{text(value)}</span>
    </span>
  );
}
