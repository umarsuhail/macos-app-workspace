/**
 * "Live component" export: a Simulation layer as a small React (Next.js) or
 * React Native file that runs the simulation itself, instead of a recording.
 * The engine inside is the editor's own, bundled by scripts/build-sim-runtime.mjs.
 */
import { encodePoints } from "../sim/grid";
import type { LiveConfig } from "../sim/live/core";
import type { Layer, Scene, ShapePoint } from "../types";
import { componentName } from "./code";
import { LIVE_RUNTIME } from "./live-runtime.generated";
import { googleFontOf } from "../fonts";

type SimLayer = Extract<Layer, { type: "sim" }>;

/** Everything the runtime needs. Logo dots are stored once, as `points`. */
export function liveConfig(scene: Scene, layer: SimLayer, points: ShapePoint[] | null): LiveConfig {
  const q = layer.params;
  const src = q.source;
  const encoded = q.mode !== "shape" ? undefined : src.kind === "logo" ? src.data : encodePoints(points ?? [], q.density);
  return {
    width: scene.width,
    height: scene.height,
    duration: scene.duration,
    fps: scene.fps,
    background: scene.transparent ? null : scene.background,
    radius: scene.radius,
    layer: { x: layer.x, y: layer.y, opacity: layer.opacity },
    params: { ...q, source: src.kind === "logo" ? { ...src, data: "" } : src },
    points: encoded,
  };
}

const header = (C: string, c: LiveConfig, lines: string[]) => `/**
 * ${C} — live particle animation, ${c.width}×${c.height}, ${c.duration}s loop. Made with Dotmotion.
${lines.map((l) => ` * ${l}`.trimEnd()).join("\n")}
 */`;

/** Text in a Google font is built in; only new text (the text prop) needs the font, fetched from Google. */
function googleNote(c: LiveConfig) {
  const src = c.params.source;
  const f = c.params.mode === "shape" && src.kind === "text" ? googleFontOf(src.font) : undefined;
  return f ? ["", `The text uses the Google font ${f.family}. When you pass text, it's loaded from fonts.googleapis.com.`] : [];
}

export function toLiveReact(scene: Scene, config: LiveConfig) {
  const C = componentName(scene.name);
  const textShape = config.params.mode === "shape" && config.params.source.kind === "text";
  return `"use client";
/* eslint-disable */
// @ts-nocheck — the bundled particle engine below is plain JavaScript.
${header(C, config, [
  "Next.js (App Router or Pages) or any React app. No dependencies: it draws on a <canvas>.",
  "Put this file in your components folder, then:",
  "",
  `  import ${C} from "@/components/${C}";`,
  "",
  `  <${C} />                                   // as designed; fills its container's width`,
  ...(textShape ? [`  <${C} text="Hello" />                       // your own words`] : []),
  `  <${C} colors={["#ffffff", "#7dd3fc"]} />`,
  `  <${C} interaction="attract" strength={3000} radius={120} />`,
  `  <${C} speed={0.5} paused={!visible} replayOnTap={false} />`,
  "",
  "It pauses off-screen and for visitors who prefer reduced motion (unless ignoreReducedMotion).",
  ...googleNote(config),
])}
import { useEffect, useRef, type CSSProperties } from "react";

export type ${C}Props = {
${textShape ? "  /** Replace the text (several lines with \\n). */\n  text?: string;\n" : ""}  /** Replace the particle colours. */
  colors?: string[];
  /** 1 = as designed. */
  speed?: number;
  /** What the pointer does to the particles. Default "repel". */
  interaction?: "repel" | "attract" | "none";
  /** How hard the pointer pushes, px/s². Default 2400. */
  strength?: number;
  /** How far the pointer reaches, px. Default 90. */
  radius?: number;
  paused?: boolean;
  /** Tap or click to play from the start. Default true. */
  replayOnTap?: boolean;
  ignoreReducedMotion?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
};

const CONFIG = ${JSON.stringify(config)};

${LIVE_RUNTIME}

export function ${C}({ ${textShape ? "text, " : ""}colors, speed = 1, interaction = "repel", strength = 2400, radius = 90, paused = false, replayOnTap = true, ignoreReducedMotion = false, label = ${JSON.stringify(scene.name)}, className, style }: ${C}Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<ReturnType<typeof DotmotionLive.mountCanvas> | null>(null);
  const opts = { ${textShape ? "text, " : ""}colors, speed, interaction, strength, radius, paused, replayOnTap, ignoreReducedMotion };

  useEffect(() => {
    live.current = DotmotionLive.mountCanvas(ref.current, CONFIG, opts);
    return () => live.current?.destroy();
  }, []);

  useEffect(() => {
    live.current?.update(opts);
  }, [${textShape ? "text, " : ""}JSON.stringify(colors), speed, interaction, strength, radius, paused, replayOnTap, ignoreReducedMotion]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "block", width: "100%", aspectRatio: "${config.width} / ${config.height}", touchAction: "pan-y", ...style }}
    />
  );
}

export default ${C};
`;
}

export function toLiveNative(scene: Scene, config: LiveConfig) {
  const C = componentName(scene.name);
  return `/* eslint-disable */
// @ts-nocheck — the bundled particle engine below is plain JavaScript.
${header(C, config, [
  "React Native / Expo. Draws with Skia; install it once:",
  "",
  "  npx expo install @shopify/react-native-skia",
  "",
  `  import ${C} from "./${C}";`,
  "",
  `  <${C} width={320} />`,
  `  <${C} colors={["#ffffff", "#7dd3fc"]} interaction="attract" />`,
  `  <${C} speed={0.5} paused={!focused} replayOnTap={false} />`,
  "",
  "The shape (text or logo) is built in; to change the text, edit it in Dotmotion and export again.",
  "It pauses when the device asks for reduced motion (unless ignoreReducedMotion).",
])}
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import { Canvas, ClipOp, PaintStyle, Picture, Skia, StrokeCap, createPicture } from "@shopify/react-native-skia";

export type ${C}Props = {
  /** Width in points; the height follows. Default ${config.width}. */
  width?: number;
  colors?: string[];
  speed?: number;
  interaction?: "repel" | "attract" | "none";
  strength?: number;
  radius?: number;
  paused?: boolean;
  replayOnTap?: boolean;
  ignoreReducedMotion?: boolean;
  label?: string;
};

const CONFIG = ${JSON.stringify(config)};

${LIVE_RUNTIME}

const paints = new Map();
function paintFor(color, stroke) {
  const key = color + (stroke ? "s" : "f");
  let p = paints.get(key);
  if (!p) {
    p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(color));
    if (stroke) {
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeCap(StrokeCap.Round);
    }
    paints.set(key, p);
  }
  return p;
}

function record(prims, scale) {
  const { width: W, height: H } = CONFIG;
  return createPicture((canvas) => {
    canvas.save();
    canvas.scale(scale, scale);
    canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, W, H), CONFIG.radius, CONFIG.radius), ClipOp.Intersect, true);
    if (CONFIG.background) {
      const bg = paintFor(CONFIG.background, false);
      bg.setAlphaf(1);
      canvas.drawRect(Skia.XYWHRect(0, 0, W, H), bg);
    }
    for (const p of prims) {
      if (p.o <= 0.001) continue;
      const a = Math.min(1, p.o);
      if (p.kind === "circle") {
        const paint = paintFor(p.fill ?? p.stroke, !p.fill);
        paint.setAlphaf(a);
        if (!p.fill) paint.setStrokeWidth(p.sw ?? 1);
        canvas.drawCircle(p.cx, p.cy, Math.max(0, p.r), paint);
      } else if (p.kind === "rect") {
        const paint = paintFor(p.fill ?? p.stroke, !p.fill);
        paint.setAlphaf(a);
        canvas.save();
        canvas.translate(p.x + p.w / 2, p.y + p.h / 2);
        if (p.rot) canvas.rotate(p.rot, 0, 0);
        const w = Math.max(0, p.w);
        const h = Math.max(0, p.h);
        const rx = Math.max(0, Math.min(p.rx, w / 2, h / 2));
        canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(-w / 2, -h / 2, w, h), rx, rx), paint);
        canvas.restore();
      } else {
        const paint = paintFor(p.stroke, true);
        paint.setAlphaf(a);
        paint.setStrokeWidth(p.sw);
        canvas.drawLine(p.x1, p.y1, p.x2, p.y2, paint);
      }
    }
    canvas.restore();
  });
}

export function ${C}({ width = ${config.width}, colors, speed = 1, interaction = "repel", strength = 2400, radius = 90, paused = false, replayOnTap = true, ignoreReducedMotion = false, label = ${JSON.stringify(scene.name)} }: ${C}Props) {
  const scale = width / CONFIG.width;
  const height = CONFIG.height * scale;
  const rt = useMemo(() => DotmotionLive.createRuntime(CONFIG, { colors, speed, interaction, strength, radius }), []);
  const [reduce, setReduce] = useState(false);
  const [picture, setPicture] = useState(() => {
    rt.tick(0);
    return record(rt.prims(), scale);
  });

  useEffect(() => {
    rt.update({ colors, speed, interaction, strength, radius });
  }, [JSON.stringify(colors), speed, interaction, strength, radius]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const still = paused || (reduce && !ignoreReducedMotion);
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      rt.tick(still ? 0 : dt);
      setPicture(record(rt.prims(), scale));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused, reduce, ignoreReducedMotion, scale]);

  const touch = (e) => rt.pointer(e.nativeEvent.locationX / scale, e.nativeEvent.locationY / scale);
  const takesTouch = interaction !== "none" || replayOnTap;

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onStartShouldSetResponder={() => takesTouch}
      onResponderGrant={(e) => {
        touch(e);
        if (replayOnTap) rt.replay();
      }}
      onResponderMove={touch}
      onResponderRelease={() => rt.pointer(null, null)}
      onResponderTerminate={() => rt.pointer(null, null)}
    >
      <Canvas style={{ width, height }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

export default ${C};
`;
}
