"use client";
/**
 * Animated text for headlines:
 *   <Typewriter words={["design", "ship", "grow"]} />   types, deletes, next word
 *   <TextReveal text="Build anything beautifully" />     words rise in when on screen
 *   <WordRotate words={["faster", "together"]} />       words slide in turn
 * All three show plain text to people who prefer reduced motion.
 */
import * as React from "react";
import { cn } from "./utils";

function useReducedMotion() {
  return React.useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

export type TypewriterProps = {
  words: string[];
  /** ms per character typed. Default 70. */
  typeSpeed?: number;
  /** ms per character deleted. Default 35. */
  deleteSpeed?: number;
  /** ms to hold a finished word. Default 1600. */
  pause?: number;
  loop?: boolean;
  /** Show a blinking caret. Default true. */
  cursor?: boolean;
  className?: string;
};

export function Typewriter({ words, typeSpeed = 70, deleteSpeed = 35, pause = 1600, loop = true, cursor = true, className }: TypewriterProps) {
  const reduced = useReducedMotion();
  const [state, setState] = React.useState({ word: 0, chars: 0, deleting: false });

  React.useEffect(() => {
    if (reduced || !words.length) return;
    const full = words[state.word % words.length];
    let delay = state.deleting ? deleteSpeed : typeSpeed;
    let next = state;
    if (!state.deleting && state.chars < full.length) next = { ...state, chars: state.chars + 1 };
    else if (!state.deleting) {
      if (!loop && state.word === words.length - 1) return;
      delay = pause;
      next = { ...state, deleting: true };
    } else if (state.chars > 0) next = { ...state, chars: state.chars - 1 };
    else next = { word: (state.word + 1) % words.length, chars: 0, deleting: false };
    const t = window.setTimeout(() => setState(next), delay);
    return () => window.clearTimeout(t);
  }, [state, words, typeSpeed, deleteSpeed, pause, loop, reduced]);

  const text = reduced ? words[0] : (words[state.word % words.length] ?? "").slice(0, state.chars);
  return (
    <span data-slot="typewriter" className={className}>
      <span aria-hidden="true">{text}</span>
      {cursor && !reduced ? (
        <span aria-hidden="true" className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.12em] animate-caret bg-current align-baseline" />
      ) : null}
      <span className="sr-only">{words.join(", ")}</span>
    </span>
  );
}

export type TextRevealProps = {
  text: string;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  /** Seconds between words. Default 0.06. */
  stagger?: number;
  className?: string;
  /** Classes for each word, e.g. to make one word a gradient. */
  wordClassName?: (word: string, index: number) => string | undefined;
};

export function TextReveal({ text, as: Comp = "span", stagger = 0.06, className, wordClassName }: TextRevealProps) {
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.setAttribute("data-visible", "");
          io.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Comp ref={ref as React.Ref<never>} data-slot="text-reveal" aria-label={text} className={cn("group/reveal", className)}>
      {words.map((w, i) => (
        <React.Fragment key={i}>
          <span
            aria-hidden="true"
            className={cn(
              "inline-block opacity-0 group-data-[visible]/reveal:animate-fade-up motion-reduce:opacity-100 motion-reduce:!animate-none",
              wordClassName?.(w, i)
            )}
            style={{ animationDelay: `${i * stagger}s` }}
          >
            {w}
          </span>
          {i < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </Comp>
  );
}

export type WordRotateProps = {
  words: string[];
  /** ms per word. Default 2400. */
  interval?: number;
  className?: string;
};

export function WordRotate({ words, interval = 2400, className }: WordRotateProps) {
  const reduced = useReducedMotion();
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    if (reduced || words.length < 2) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => window.clearInterval(t);
  }, [words.length, interval, reduced]);
  return (
    <span data-slot="word-rotate" className={cn("inline-grid overflow-hidden align-bottom", className)}>
      {words.map((w, n) => (
        <span
          key={n === i ? `on-${i}` : `off-${n}`}
          aria-hidden={n !== i || undefined}
          className={cn("[grid-area:1/1]", n === i ? "animate-word-up motion-reduce:animate-none" : "invisible")}
        >
          {w}
        </span>
      ))}
    </span>
  );
}
