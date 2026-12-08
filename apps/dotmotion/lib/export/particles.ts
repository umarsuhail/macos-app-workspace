/**
 * Bridge to particles.js / tsParticles:
 *  - import a particles.js or tsParticles JSON config into a Particles layer
 *  - export a Particles layer as a live, interactive tsParticles config + component
 */
import { clamp } from "../math";
import type { ParticlesParams } from "../types";

type AnyObj = Record<string, unknown>;
const get = (o: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as AnyObj)[k] : undefined), o);

const num = (v: unknown, fb: number) => {
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    const o = v as AnyObj;
    if (typeof o.max === "number") return o.max;
    if (typeof o.value === "number") return o.value;
  }
  return fb;
};
const numMin = (v: unknown, fb: number) => (v && typeof v === "object" && typeof (v as AnyObj).min === "number" ? ((v as AnyObj).min as number) : fb);

function colors(v: unknown): string[] | null {
  if (typeof v === "string") return v.startsWith("#") ? [v] : null;
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string" && x.startsWith("#"));
  if (v && typeof v === "object") return colors((v as AnyObj).value);
  return null;
}

/** Accepts particles.js (v2) and tsParticles (v2–v4) configs. */
export function importParticlesConfig(json: string, base: ParticlesParams): ParticlesParams {
  const cfg = JSON.parse(json) as AnyObj;
  const p = (cfg.particles ?? cfg) as AnyObj;
  const out: ParticlesParams = { ...base };

  out.count = clamp(Math.round(num(get(p, "number.value"), base.count)), 1, 300);
  const c =
    colors(get(p, "color")) ?? colors(get(p, "paint.fill.color")) ?? colors(get(p, "paint.color")) ?? colors(get(p, "fill.color"));
  if (c?.length) out.colors = c.slice(0, 6);

  const size = get(p, "size.value");
  out.sizeMax = clamp(num(size, base.sizeMax), 0.5, 40);
  out.sizeMin = clamp(numMin(size, get(p, "size.random") ? out.sizeMax * 0.3 : out.sizeMax), 0.3, out.sizeMax);

  const op = get(p, "opacity.value");
  out.opacityMax = clamp(num(op, base.opacityMax), 0.05, 1);
  out.opacityMin = clamp(numMin(op, get(p, "opacity.random") ? out.opacityMax * 0.3 : out.opacityMax), 0, out.opacityMax);

  const shape = get(p, "shape.type");
  const s = Array.isArray(shape) ? shape[0] : shape;
  out.shape = s === "square" || s === "edge" ? "square" : "circle";

  const links = (get(p, "links") ?? get(p, "line_linked")) as AnyObj | undefined;
  if (links) {
    out.links = links.enable === true;
    out.linkDistance = clamp(num(links.distance, base.linkDistance), 10, 300);
    out.linkOpacity = clamp(num(links.opacity, base.linkOpacity), 0, 1);
    out.linkWidth = clamp(num(links.width, base.linkWidth), 0.2, 6);
    const lc = colors(links.color);
    if (lc?.length) out.linkColor = lc[0];
  }

  const speed = num(get(p, "move.speed"), 2);
  const dir = String(get(p, "move.direction") ?? "none");
  out.speed = clamp(Math.round(speed / 2), 1, 5);
  out.spread = clamp(speed * 8, 4, 120);
  out.motion = dir === "top" ? "rise" : dir === "bottom" ? "fall" : get(p, "move.enable") === false ? "twinkle" : "drift";
  return out;
}

/** A tsParticles v4 config that looks like the layer, with hover and click interactions. */
export function toTsParticlesOptions(q: ParticlesParams, background: string | null) {
  return {
    fullScreen: { enable: false },
    background: { color: { value: background ?? "transparent" } },
    fpsLimit: 60,
    detectRetina: true,
    particles: {
      number: { value: q.count },
      paint: { fill: { enable: true, color: { value: q.colors.length === 1 ? q.colors[0] : q.colors } } },
      shape: { type: q.shape },
      opacity: { value: { min: q.opacityMin, max: q.opacityMax } },
      size: { value: { min: q.sizeMin, max: q.sizeMax } },
      links: { enable: q.links, distance: q.linkDistance, color: q.linkColor, opacity: q.linkOpacity, width: q.linkWidth },
      move: {
        enable: q.motion !== "twinkle",
        speed: q.motion === "drift" ? Math.max(0.3, q.spread / 30) : q.speed * 1.2,
        direction: q.motion === "rise" ? "top" : q.motion === "fall" ? "bottom" : "none",
        random: q.motion === "drift",
        straight: q.motion === "rise" || q.motion === "fall",
        outModes: { default: "out" },
      },
    },
    interactivity: {
      events: { onHover: { enable: true, mode: q.links ? "grab" : "repulse" }, onClick: { enable: true, mode: "push" } },
      modes: { grab: { distance: 140, links: { opacity: 0.6 } }, repulse: { distance: 90 }, push: { quantity: 4 } },
    },
  };
}

export function tsParticlesComponent(name: string, q: ParticlesParams, background: string | null) {
  const options = JSON.stringify(toTsParticlesOptions(q, background), null, 2).replace(/\n/g, "\n");
  return `"use client";
/**
 * ${name} — interactive particles (hover to grab/repel, click to add).
 * npm i @tsparticles/react @tsparticles/slim @tsparticles/engine
 */
import { Particles, ParticlesProvider } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import type { ISourceOptions } from "@tsparticles/engine";

const options = ${options} as unknown as ISourceOptions;

export function ${name}({ className }: { className?: string }) {
  return (
    <ParticlesProvider init={async (engine) => { await loadSlim(engine); }}>
      <Particles id="${name.toLowerCase()}" options={options} className={className} />
    </ParticlesProvider>
  );
}

export default ${name};
`;
}

export const SAMPLE_PARTICLES_JS = `{
  "particles": {
    "number": { "value": 80 },
    "color": { "value": "#ffffff" },
    "shape": { "type": "circle" },
    "opacity": { "value": 0.5, "random": true },
    "size": { "value": 3, "random": true },
    "line_linked": { "enable": true, "distance": 150, "color": "#ffffff", "opacity": 0.4, "width": 1 },
    "move": { "enable": true, "speed": 3, "direction": "none" }
  }
}`;
