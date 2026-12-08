/**
 * Baked animation → an SVG element tree with SMIL <animate> children.
 * SVG, React and HTML exports all serialize this same tree.
 * SMIL animates in every modern browser, including as <img src="x.svg">.
 */
import { precision, round, sample, trackOf, unionTimes } from "../bake";
import type { Baked, BakedPrim, Track } from "../types";

export type Node = { tag: string; attrs: Record<string, string | number>; children: Node[] };

const SVG_ATTR: Record<string, string> = { o: "opacity", sw: "stroke-width", w: "width", h: "height" };
const fmt = (v: number, a: string) => String(round(v, precision(a)));
const fmtT = (t: number) => String(round(t, 4));

function animate(attr: string, tr: Track, dur: number): Node {
  return {
    tag: "animate",
    attrs: {
      attributeName: SVG_ATTR[attr] ?? attr,
      dur: `${dur}s`,
      repeatCount: "indefinite",
      values: tr.values.map((v) => fmt(v, attr)).join(";"),
      keyTimes: tr.times.map(fmtT).join(";"),
    },
    children: [],
  };
}

function primNode(p: BakedPrim, dur: number): Node {
  const attrs: Record<string, string | number> = {};
  const children: Node[] = [];
  const nums = { circle: ["cx", "cy", "r"], rect: ["x", "y", "w", "h", "rx"], line: ["x1", "y1", "x2", "y2"] }[p.kind];

  for (const a of [...nums, "sw", "o"]) {
    const v = p.fixed[a];
    if (typeof v === "number") {
      if (a === "o" && v === 1) continue;
      attrs[SVG_ATTR[a] ?? a] = fmt(v, a);
    }
    if (p.tracks[a]) {
      attrs[SVG_ATTR[a] ?? a] = fmt(p.tracks[a].values[0], a);
      children.push(animate(a, p.tracks[a], dur));
    }
  }

  if (p.kind === "line") {
    attrs.stroke = p.fixed.stroke as string;
    attrs["stroke-linecap"] = "round";
  } else {
    attrs.fill = (p.fixed.fill as string) ?? "none";
    if (p.fixed.stroke) attrs.stroke = p.fixed.stroke as string;
  }

  if (p.kind === "rect") {
    const rotAnimated = !!p.tracks.rot;
    const rot0 = rotAnimated ? p.tracks.rot.values[0] : ((p.fixed.rot as number) ?? 0);
    if (rotAnimated || rot0 !== 0) {
      // Rotate around the rect's (possibly moving) center
      const times = rotAnimated ? unionTimes(p, ["rot", "x", "y", "w", "h"]) : [0];
      const at = (t: number) => {
        const cx = sample(trackOf(p, "x"), t) + sample(trackOf(p, "w"), t) / 2;
        const cy = sample(trackOf(p, "y"), t) + sample(trackOf(p, "h"), t) / 2;
        return `${round(sample(trackOf(p, "rot"), t), 2)} ${round(cx, 2)} ${round(cy, 2)}`;
      };
      attrs.transform = `rotate(${at(0)})`;
      if (rotAnimated)
        children.push({
          tag: "animateTransform",
          attrs: {
            attributeName: "transform",
            type: "rotate",
            dur: `${dur}s`,
            repeatCount: "indefinite",
            values: times.map(at).join(";"),
            keyTimes: times.map(fmtT).join(";"),
          },
          children: [],
        });
    }
  }
  return { tag: p.kind, attrs, children };
}

export function svgTree(b: Baked, clipId = `dm-${slug(b.name)}`): Node {
  const children: Node[] = [];
  if (b.background)
    children.push({ tag: "rect", attrs: { width: b.width, height: b.height, rx: b.radius, fill: b.background }, children: [] });
  const g: Node = { tag: "g", attrs: {}, children: b.prims.map((p) => primNode(p, b.duration)) };
  if (b.radius > 0) {
    // Clip to the rounded card so particles don't spill past the corners
    children.unshift({
      tag: "defs",
      attrs: {},
      children: [
        {
          tag: "clipPath",
          attrs: { id: clipId },
          children: [{ tag: "rect", attrs: { width: b.width, height: b.height, rx: b.radius }, children: [] }],
        },
      ],
    });
    g.attrs["clip-path"] = `url(#${clipId})`;
  }
  children.push(g);
  return {
    tag: "svg",
    attrs: { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${b.width} ${b.height}`, width: b.width, height: b.height },
    children,
  };
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "animation";

const esc = (s: string | number) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function toXml(n: Node, indent = "", pretty = true): string {
  const attrs = Object.entries(n.attrs)
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join("");
  const nl = pretty ? "\n" : "";
  if (!n.children.length) return `${indent}<${n.tag}${attrs}/>`;
  const inner = n.children.map((c) => toXml(c, pretty ? indent + "  " : "", pretty)).join(nl);
  return `${indent}<${n.tag}${attrs}>${nl}${inner}${nl}${indent}</${n.tag}>`;
}

/* ---------- JSX ---------- */

const JSX_ATTR: Record<string, string> = {
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "clip-path": "clipPath",
};

export function toJsx(n: Node, indent: string, rootExtra = ""): string {
  const attrs = Object.entries(n.attrs)
    .filter(([k]) => k !== "xmlns" || n.tag !== "svg")
    .map(([k, v]) => ` ${JSX_ATTR[k] ?? k}=${typeof v === "number" ? `{${v}}` : `"${esc(v)}"`}`)
    .join("");
  const extra = n.tag === "svg" ? rootExtra : "";
  if (!n.children.length) return `${indent}<${n.tag}${attrs}${extra} />`;
  const inner = n.children.map((c) => toJsx(c, indent + "  ")).join("\n");
  return `${indent}<${n.tag}${attrs}${extra}>\n${inner}\n${indent}</${n.tag}>`;
}
