/** Text exports: animated SVG, React component, React Native component, standalone HTML. */
import { precision, round, sample, trackOf, unionTimes } from "../bake";
import type { Baked, BakedPrim } from "../types";
import { slug, svgTree, toJsx, toXml } from "./tree";

export const componentName = (name: string) => {
  const pascal = slug(name)
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return /^[A-Z]/.test(pascal) ? pascal : `Anim${pascal}`;
};

export function toSvg(b: Baked) {
  return `<!-- ${b.name} — made with Dotmotion. ${b.duration}s loop. -->\n` + toXml(svgTree(b)) + "\n";
}

export function toReact(b: Baked) {
  const C = componentName(b.name);
  const jsx = toJsx(svgTree(b), "    ", ` ref={ref} role="img" aria-label={label} {...props}`);
  return `"use client";
/**
 * ${b.name} — ${b.width}×${b.height}, ${b.duration}s loop. Made with Dotmotion.
 * Pure SVG + SMIL: no dependencies. Works in Next.js (App Router and Pages).
 *
 *   <${C} />                       // native size
 *   <${C} width="100%" height="auto" />
 *   <${C} paused />                // stop the animation
 */
import { useEffect, useRef, type SVGProps } from "react";

export type ${C}Props = SVGProps<SVGSVGElement> & {
  /** Pause the animation. It also pauses for visitors who prefer reduced motion. */
  paused?: boolean;
  label?: string;
};

export function ${C}({ paused = false, label = ${JSON.stringify(b.name)}, ...props }: ${C}Props) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => (paused || reduce.matches ? svg.pauseAnimations() : svg.unpauseAnimations());
    apply();
    reduce.addEventListener("change", apply);
    return () => reduce.removeEventListener("change", apply);
  }, [paused]);

  return (
${jsx}
  );
}

export default ${C};
`;
}

/* ---------- React Native ---------- */

const RN_ATTR: Record<string, string> = { o: "opacity", sw: "strokeWidth", w: "width", h: "height" };

function rnPrim(p: BakedPrim, i: number, lines: string[], ind: string) {
  const props: string[] = [];
  const animated = Object.keys(p.tracks).filter((a) => a !== "rot").length > 0;
  const nums = { circle: ["cx", "cy", "r"], rect: ["x", "y", "w", "h", "rx"], line: ["x1", "y1", "x2", "y2"] }[p.kind];
  for (const a of [...nums, "sw", "o"]) {
    const name = RN_ATTR[a] ?? a;
    const tr = p.tracks[a];
    if (tr) {
      const vals = tr.values.map((v) => round(v, precision(a)));
      props.push(`${name}={i([${tr.times.join(",")}], [${vals.join(",")}])}`);
    } else if (typeof p.fixed[a] === "number" && !(a === "o" && p.fixed[a] === 1)) props.push(`${name}={${p.fixed[a]}}`);
  }
  if (p.kind === "line") props.push(`stroke="${p.fixed.stroke}"`, `strokeLinecap="round"`);
  else {
    props.push(`fill="${p.fixed.fill ?? "none"}"`);
    if (p.fixed.stroke) props.push(`stroke="${p.fixed.stroke}"`);
  }
  const Tag = { circle: "Circle", rect: "Rect", line: "Line" }[p.kind];
  const el = `<${animated ? "A" + Tag : Tag} ${props.join(" ")} />`;

  if (p.kind === "rect" && (p.tracks.rot || p.fixed.rot)) {
    // rotate around the center with an animated group
    const times = p.tracks.rot ? unionTimes(p, ["rot", "x", "y", "w", "h"]) : [0, 1];
    const rot = times.map((t) => round(sample(trackOf(p, "rot"), t), 2));
    const ox = times.map((t) => round(sample(trackOf(p, "x"), t) + sample(trackOf(p, "w"), t) / 2, 2));
    const oy = times.map((t) => round(sample(trackOf(p, "y"), t) + sample(trackOf(p, "h"), t) / 2, 2));
    const k = `[${times.join(",")}]`;
    lines.push(
      `${ind}<AG key={${i}} rotation={i(${k}, [${rot.join(",")}])} originX={i(${k}, [${ox.join(",")}])} originY={i(${k}, [${oy.join(",")}])}>`,
      `${ind}  ${el}`,
      `${ind}</AG>`
    );
  } else lines.push(`${ind}${el.replace(/^<(\w+) /, `<$1 key={${i}} `)}`);
}

export function toReactNative(b: Baked) {
  const C = componentName(b.name);
  const lines: string[] = [];
  const ind = "        ";
  b.prims.forEach((p, i) => rnPrim(p, i, lines, ind));
  const bg = b.background ? `\n${ind}<Rect width={${b.width}} height={${b.height}} rx={${b.radius}} fill="${b.background}" />` : "";
  return `/**
 * ${b.name} — ${b.width}×${b.height}, ${b.duration}s loop. Made with Dotmotion.
 * Expo / React Native. Needs react-native-svg:  npx expo install react-native-svg
 *
 *   <${C} />               // native size
 *   <${C} width={160} />   // scales, keeps the aspect ratio
 *   <${C} paused />
 */
import { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, Rect } from "react-native-svg";

const ACircle = Animated.createAnimatedComponent(Circle);
const ARect = Animated.createAnimatedComponent(Rect);
const ALine = Animated.createAnimatedComponent(Line);
const AG = Animated.createAnimatedComponent(G);

export type ${C}Props = { width?: number; paused?: boolean };

export function ${C}({ width = ${b.width}, paused = false }: ${C}Props) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (paused) return;
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: ${Math.round(b.duration * 1000)}, easing: Easing.linear, useNativeDriver: false })
    );
    loop.start();
    return () => loop.stop();
  }, [paused, t]);

  const i = (inputRange: number[], outputRange: number[]) => t.interpolate({ inputRange, outputRange });

  return (
    <Svg width={width} height={(width * ${b.height}) / ${b.width}} viewBox="0 0 ${b.width} ${b.height}">
      <Defs>
        <ClipPath id="clip">
          <Rect width={${b.width}} height={${b.height}} rx={${b.radius}} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#clip)">${bg}
${lines.join("\n")}
      </G>
    </Svg>
  );
}

export default ${C};
`;
}

/* ---------- Standalone HTML ---------- */

export function toHtml(b: Baked) {
  const svg = toXml(svgTree(b), "    ");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${b.name}</title>
  <style>
    html, body { height: 100%; margin: 0; }
    body { display: grid; place-items: center; gap: 16px; background: #0a0a0a; color: #bdbdbd; font: 14px system-ui, sans-serif; }
    .stage svg { max-width: min(90vw, ${b.width}px); height: auto; display: block; }
    button { background: #1a1a1a; color: #fff; border: 1px solid #2a2a2a; border-radius: 999px; padding: 8px 16px; font: inherit; cursor: pointer; }
    button:focus-visible { outline: 2px solid #d71921; outline-offset: 2px; }
  </style>
</head>
<body>
  <main style="display:grid;gap:16px;justify-items:center">
    <div class="stage">
${svg}
    </div>
    <button id="toggle" type="button">Pause</button>
  </main>
  <script>
    const svg = document.querySelector(".stage svg");
    const btn = document.getElementById("toggle");
    btn.addEventListener("click", () => {
      const paused = svg.animationsPaused();
      paused ? svg.unpauseAnimations() : svg.pauseAnimations();
      btn.textContent = paused ? "Pause" : "Play";
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { svg.pauseAnimations(); btn.textContent = "Play"; }
  </script>
</body>
</html>
`;
}

export const bytes = (s: string) => new Blob([s]).size;
export const prettyBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
