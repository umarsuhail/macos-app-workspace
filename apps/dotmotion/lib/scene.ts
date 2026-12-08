import { defaultSimParams } from "./sim/params";
import type { Layer, LayerType, Scene } from "./types";

export const RED = "#d71921";

let counter = 0;
export const newId = () => `l${Date.now().toString(36)}${(counter++).toString(36)}`;

export const LAYER_INFO: Record<LayerType, { label: string; hint: string }> = {
  particles: { label: "Particles", hint: "Drifting, rising or orbiting dots with optional links" },
  dotText: { label: "Dot text", hint: "Dot-matrix lettering with type, scan, wave and glitch effects" },
  dotRing: { label: "Dot ring", hint: "Progress, loader or countdown made of dots" },
  ripple: { label: "Glyph pulse", hint: "Rings that pulse outwards" },
  bars: { label: "Equalizer", hint: "Bars or dot columns that bounce like music" },
  dotGrid: { label: "Dot grid", hint: "A field of dots with waves and ripples" },
  shape: { label: "Shape", hint: "A circle, ring, square or line tweened from → to" },
  sim: { label: "Simulation", hint: "Particles that form text or a logo, or flow like confetti, fire and snow" },
};

type LayerOverrides = Partial<Pick<Layer, "name" | "visible" | "x" | "y" | "opacity">> & { params?: Record<string, unknown> };

export function makeLayer(type: LayerType, overrides: LayerOverrides = {}): Layer {
  const base = { id: newId(), name: LAYER_INFO[type].label, visible: true, x: 0, y: 0, opacity: 1 };
  const { params, ...rest } = overrides;
  const p = (defaults: object) => ({ ...defaults, ...(params ?? {}) });
  switch (type) {
    case "particles":
      return {
        ...base,
        ...rest,
        type,
        params: p({
          count: 48,
          seed: 7,
          sizeMin: 1,
          sizeMax: 3,
          colors: ["#ffffff"],
          opacityMin: 0.35,
          opacityMax: 1,
          motion: "drift",
          speed: 2,
          spread: 26,
          shape: "circle",
          links: true,
          linkDistance: 62,
          linkColor: "#ffffff",
          linkOpacity: 0.35,
          linkWidth: 1,
        }),
      } as Layer;
    case "dotText":
      return {
        ...base,
        ...rest,
        type,
        params: p({
          text: "HELLO",
          dotSize: 3.2,
          pitch: 9,
          color: "#ffffff",
          showOff: true,
          offColor: "#1c1c1c",
          effect: "type",
          seed: 3,
        }),
      } as Layer;
    case "dotRing":
      return {
        ...base,
        ...rest,
        type,
        params: p({
          dots: 36,
          radius: 140,
          dotSize: 5,
          color: "#ffffff",
          showTrack: true,
          trackColor: "#262626",
          mode: "fill",
          value: 0.75,
          tail: 10,
        }),
      } as Layer;
    case "ripple":
      return {
        ...base,
        ...rest,
        type,
        params: p({ rings: 3, maxRadius: 180, strokeWidth: 2, color: RED, centerDot: true, centerSize: 14 }),
      } as Layer;
    case "bars":
      return {
        ...base,
        ...rest,
        type,
        params: p({ count: 14, barWidth: 10, gap: 8, minHeight: 10, maxHeight: 150, color: "#ffffff", style: "dots", seed: 5 }),
      } as Layer;
    case "dotGrid":
      return {
        ...base,
        ...rest,
        type,
        params: p({ cols: 15, rows: 15, spacing: 24, dotSize: 4, color: "#ffffff", effect: "ripple", amount: 0.7, seed: 11 }),
      } as Layer;
    case "shape":
      return {
        ...base,
        ...rest,
        type,
        params: p({
          kind: "circle",
          width: 60,
          height: 60,
          radius: 12,
          color: RED,
          strokeWidth: 3,
          from: { x: -100, y: 0, scale: 1, rotate: 0, opacity: 1 },
          to: { x: 100, y: 0, scale: 0.6, rotate: 180, opacity: 1 },
          easing: "easeInOut",
          mode: "yoyo",
        }),
      } as Layer;
    case "sim":
      return { ...base, ...rest, type, params: p(defaultSimParams()) } as Layer;
  }
}

const scene = (s: Partial<Scene> & { name: string; layers: Layer[] }): Scene => ({
  width: 400,
  height: 400,
  duration: 4,
  fps: 30,
  background: "#000000",
  transparent: false,
  radius: 48,
  ...s,
});

export type Template = { id: string; title: string; make: () => Scene };

export const TEMPLATES: Template[] = [
  {
    id: "particles",
    title: "Particle field",
    make: () => scene({ name: "Particle field", layers: [makeLayer("particles")] }),
  },
  {
    id: "clock",
    title: "Dot clock",
    make: () =>
      scene({
        name: "Dot clock",
        layers: [
          makeLayer("dotText", { name: "Time", params: { text: "12:45", dotSize: 3.6, pitch: 10, effect: "blink" } }),
          makeLayer("dotText", {
            name: "Date",
            y: 82,
            params: { text: "WED 07", dotSize: 1.6, pitch: 5, color: "#9a9a9a", showOff: false, effect: "static" },
          }),
          makeLayer("shape", {
            name: "Red dot",
            x: 120,
            y: -120,
            params: {
              kind: "circle",
              width: 14,
              height: 14,
              from: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 },
              to: { x: 0, y: 0, scale: 0.7, rotate: 0, opacity: 0.4 },
              easing: "easeInOut",
              mode: "yoyo",
            },
          }),
        ],
      }),
  },
  {
    id: "glyph",
    title: "Glyph pulse",
    make: () =>
      scene({
        name: "Glyph pulse",
        duration: 3,
        layers: [
          makeLayer("dotGrid", { name: "Grid", opacity: 0.35, params: { effect: "breathe", amount: 0.2, color: "#3a3a3a" } }),
          makeLayer("ripple"),
        ],
      }),
  },
  {
    id: "battery",
    title: "Battery",
    make: () =>
      scene({
        name: "Battery",
        layers: [
          makeLayer("dotRing", { params: { value: 0.82 } }),
          makeLayer("dotText", { name: "Percent", params: { text: "82%", dotSize: 3.4, pitch: 9.5, effect: "pulse", showOff: false } }),
        ],
      }),
  },
  {
    id: "music",
    title: "Now playing",
    make: () =>
      scene({
        name: "Now playing",
        duration: 4,
        layers: [
          makeLayer("bars", { y: 30, params: { color: "#ffffff" } }),
          makeLayer("dotText", {
            name: "Label",
            y: -130,
            params: { text: "NOW PLAYING", dotSize: 1.6, pitch: 5, effect: "scan", color: RED, showOff: false },
          }),
        ],
      }),
  },
  {
    id: "loader",
    title: "Loader",
    make: () =>
      scene({
        name: "Loader",
        duration: 2,
        layers: [
          makeLayer("dotRing", { params: { mode: "spin", color: RED, dots: 24, radius: 110, dotSize: 6, tail: 9 } }),
          makeLayer("dotText", { name: "Label", params: { text: "SYNC", effect: "pulse", dotSize: 2.6, pitch: 7.5, showOff: false } }),
        ],
      }),
  },
  {
    id: "embers",
    title: "Rising embers",
    make: () =>
      scene({
        name: "Rising embers",
        duration: 6,
        layers: [
          makeLayer("particles", {
            params: { motion: "rise", count: 70, colors: [RED, "#ffffff", "#ff6a5f"], links: false, sizeMax: 3.5, speed: 2 },
          }),
        ],
      }),
  },
  {
    id: "wave",
    title: "Dot wave",
    make: () => scene({ name: "Dot wave", duration: 3, layers: [makeLayer("dotGrid", { params: { effect: "diagonal" } })] }),
  },
  {
    id: "weather",
    title: "Rain",
    make: () =>
      scene({
        name: "Rain",
        layers: [
          makeLayer("particles", {
            name: "Rain",
            params: { motion: "fall", count: 80, sizeMin: 0.8, sizeMax: 1.8, links: false, speed: 3, colors: ["#8fb3ff", "#ffffff"] },
          }),
          makeLayer("dotText", { name: "Temp", params: { text: "18°", dotSize: 4, pitch: 11, effect: "static", showOff: false } }),
        ],
      }),
  },
  {
    id: "wide",
    title: "Wide orbit",
    make: () =>
      scene({
        name: "Wide orbit",
        width: 800,
        height: 400,
        radius: 56,
        duration: 8,
        layers: [
          makeLayer("particles", { params: { motion: "orbit", count: 90, links: true, linkDistance: 60, speed: 1 } }),
          makeLayer("dotText", { name: "Title", params: { text: "ORBIT", effect: "wave", showOff: false } }),
        ],
      }),
  },
];

export const SIZES = [
  { label: "2×2", width: 400, height: 400 },
  { label: "4×2", width: 800, height: 400 },
  { label: "4×4", width: 800, height: 800 },
  { label: "2×1", width: 400, height: 200 },
  { label: "Banner", width: 1200, height: 400 },
];

export const defaultScene = () => TEMPLATES[0].make();
