"use client";
import { useId, useState } from "react";
import { SHAPE_CAP, EMIT_CAP } from "../lib/sim/params";
import { resetSimParams, SIM_PRESETS } from "../lib/sim/presets";
import { FontPicker, useFontsVersion } from "./FontPicker";
import { hasLogoFile, rasteriseLogo, rememberLogoFile, resampleLogo, shapePointsSync, type LogoResult } from "../lib/sim/sources";
import { useStore } from "../lib/store";
import type { Layer, ShapeSource, SimParams } from "../lib/types";
import { Label, Section, Segmented, Slider, Toggle } from "./controls";
import { ColorList } from "./Inspector";

type SimLayer = Extract<Layer, { type: "sim" }>;
type TextSource = Extract<ShapeSource, { kind: "text" }>;
type LogoSource = Extract<ShapeSource, { kind: "logo" }>;

const LOGO_TYPES = ".svg,.png,.jpg,.jpeg,.webp";

function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        rows={2}
        maxLength={200}
        onChange={(e) => onChange(e.target.value)}
        className="resize-y rounded-2xl border border-line bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-fg"
      />
    </div>
  );
}

function Hint({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "warn" }) {
  return <p className={tone === "warn" ? "rounded-xl border border-line bg-panel-2 p-2.5 text-xs text-fg" : "text-xs text-muted"}>{children}</p>;
}

/** The three timeline shares, kept summing to 1 when one is moved. */
function setShare(q: SimParams, key: "gather" | "hold" | "dissolve", v: number): Partial<SimParams> {
  const others = (["gather", "hold", "dissolve"] as const).filter((k) => k !== key);
  const rest = q[others[0]] + q[others[1]] || 1;
  const left = 1 - v;
  return { [key]: v, [others[0]]: (q[others[0]] / rest) * left, [others[1]]: (q[others[1]] / rest) * left };
}

function ShapeSourceSection({ layer }: { layer: SimLayer }) {
  const q = layer.params;
  const patch = useStore((s) => s.patchParams);
  const fileId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<LogoResult | null>(null);
  const [dragging, setDragging] = useState(false);

  const src = q.source;
  const setText = (p: Partial<TextSource>) => patch(layer.id, { source: { ...(src as TextSource), ...p } });

  async function applyLogo(run: () => Promise<LogoResult | null>, next: Omit<LogoSource, "data" | "kind">) {
    setBusy(true);
    setError(null);
    try {
      const res = await run();
      if (!res) return;
      setLast(res);
      patch(layer.id, { source: { kind: "logo", ...next, data: res.data } });
    } catch {
      setError("Couldn't read that file. Try an SVG, PNG, JPG or WebP.");
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File | undefined) {
    if (!file) return;
    rememberLogoFile(layer.id, file);
    const size = src.kind === "logo" ? src.size : 220;
    const ignoreBackground = src.kind === "logo" ? src.ignoreBackground : false;
    patch(layer.id, { colorMode: "source" });
    void applyLogo(() => rasteriseLogo(file, size, q.density, ignoreBackground), { name: file.name, size, ignoreBackground });
  }

  function relogo(p: { size?: number; density?: number; ignoreBackground?: boolean }) {
    if (src.kind !== "logo") return;
    const size = p.size ?? src.size;
    const density = p.density ?? q.density;
    const ignoreBackground = p.ignoreBackground ?? src.ignoreBackground;
    if (p.density !== undefined) patch(layer.id, { density });
    void applyLogo(() => resampleLogo(layer.id, size, density, ignoreBackground), { name: src.name, size, ignoreBackground });
  }

  useFontsVersion(); // recount once a Google font has loaded
  const canResample = src.kind === "logo" && hasLogoFile(layer.id);
  const count = src.kind === "text" ? (shapePointsSync(src, q.density)?.length ?? 0) : (last?.count ?? null);

  return (
    <Section title="Source">
      <Segmented
        label="Shape from"
        value={src.kind}
        options={[
          { value: "text", label: "Text" },
          { value: "logo", label: "Logo" },
        ]}
        onChange={(kind) => {
          if (kind === src.kind) return;
          patch(layer.id, {
            source:
              kind === "text"
                ? { kind: "text", text: "HELLO", font: "system-ui", weight: 800, size: 120, letterSpacing: 4, lineHeight: 1.1 }
                : { kind: "logo", name: "", size: 220, ignoreBackground: false, data: "" },
          });
        }}
      />

      {src.kind === "text" ? (
        <>
          <TextArea label="Text" value={src.text} onChange={(text) => setText({ text })} />
          <FontPicker value={src.font} weight={src.weight} onChange={(font) => setText({ font })} />
          <Slider label="Weight" value={src.weight} min={100} max={900} step={100} onChange={(weight) => setText({ weight })} />
          <Slider label="Size" value={src.size} min={20} max={400} onChange={(size) => setText({ size })} unit="px" />
          <Slider label="Letter spacing" value={src.letterSpacing} min={-10} max={40} onChange={(letterSpacing) => setText({ letterSpacing })} unit="px" />
          <Slider label="Line height" value={src.lineHeight} min={0.7} max={2} step={0.05} onChange={(lineHeight) => setText({ lineHeight })} />
        </>
      ) : (
        <>
          <label
            htmlFor={fileId}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              upload(e.dataTransfer.files[0]);
            }}
            className={
              "grid cursor-pointer place-items-center gap-1 rounded-2xl border border-dashed p-4 text-center text-sm transition-colors " +
              (dragging ? "border-fg text-fg" : "border-line text-muted hover:border-fg hover:text-fg")
            }
          >
            <span className="font-mono text-[10px] uppercase tracking-wider">{busy ? "Sampling…" : src.name ? "Replace logo" : "Upload logo"}</span>
            <span className="text-xs">{src.name || "SVG, PNG, JPG or WebP — drop it here or click"}</span>
          </label>
          <input id={fileId} type="file" accept={LOGO_TYPES} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
          {error ? <Hint tone="warn">{error}</Hint> : null}
          {src.data ? (
            <>
              <Slider label="Logo size" value={src.size} min={40} max={600} onChange={(size) => (canResample ? relogo({ size }) : undefined)} unit="px" />
              <Toggle label="Ignore background colour" checked={src.ignoreBackground} onChange={(ignoreBackground) => (canResample ? relogo({ ignoreBackground }) : undefined)} />
              {!canResample ? <Hint>Re-upload the logo to change its size, density or background.</Hint> : null}
            </>
          ) : null}
        </>
      )}

      <Slider
        label="Density (dot spacing)"
        value={q.density}
        min={2}
        max={20}
        onChange={(density) => (src.kind === "logo" ? (canResample ? relogo({ density }) : undefined) : patch(layer.id, { density }))}
        unit="px"
      />
      {count !== null ? (
        count >= SHAPE_CAP || last?.thinned ? (
          <Hint tone="warn">Thinned to {SHAPE_CAP.toLocaleString()} particles — raise the spacing for a cleaner shape.</Hint>
        ) : (
          <Hint>{count.toLocaleString()} particles</Hint>
        )
      ) : null}
    </Section>
  );
}

/** Two-step reset: the first click asks, a second click within 3 s resets. */
function ResetButton({ layer }: { layer: SimLayer }) {
  const patch = useStore((s) => s.patchParams);
  const [armed, setArmed] = useState(false);
  const preset = SIM_PRESETS.find((p) => p.id === layer.params.preset);
  return (
    <button
      type="button"
      title={preset ? `Back to the “${preset.title}” settings (keeps your text or logo)` : "Back to the default settings (keeps your text or logo)"}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
          return;
        }
        setArmed(false);
        patch(layer.id, resetSimParams(layer.params));
      }}
      className={
        "cursor-pointer rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors " +
        (armed ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-fg hover:text-fg")
      }
    >
      {armed ? "Click to confirm" : "Reset"}
    </button>
  );
}

export function SimInspector({ layer }: { layer: SimLayer }) {
  const q = layer.params;
  const patch = useStore((s) => s.patchParams);
  const set = <K extends keyof SimParams>(k: K) => (v: SimParams[K]) => patch(layer.id, { [k]: v });
  const emit = q.mode !== "shape";

  return (
    <>
      <Section title="Simulation" action={<ResetButton layer={layer} />}>
        <Segmented
          label="Mode"
          value={q.mode}
          options={[
            { value: "shape", label: "Shape" },
            { value: "stream", label: "Stream" },
            { value: "burst", label: "Burst" },
          ]}
          onChange={set("mode")}
        />
      </Section>

      {q.mode === "shape" ? (
        <>
          <ShapeSourceSection layer={layer} />
          <Section title="Timeline">
            <Segmented
              label="Play"
              value={q.shapeMode}
              options={[
                { value: "full", label: "Form & dissolve" },
                { value: "gatherOnly", label: "Form" },
                { value: "dissolveOnly", label: "Dissolve" },
              ]}
              onChange={set("shapeMode")}
            />
            <Slider label="Gather" value={q.gather} min={0.05} max={0.9} step={0.05} onChange={(v) => patch(layer.id, setShare(q, "gather", v))} />
            <Slider label="Hold" value={q.hold} min={0.05} max={0.9} step={0.05} onChange={(v) => patch(layer.id, setShare(q, "hold", v))} />
            <Slider label="Dissolve" value={q.dissolve} min={0.05} max={0.9} step={0.05} onChange={(v) => patch(layer.id, setShare(q, "dissolve", v))} />
            <Segmented
              label="Come from"
              value={q.scatter}
              options={[
                { value: "random", label: "Random" },
                { value: "center", label: "Centre" },
                { value: "edges", label: "Edges" },
                { value: "rain", label: "Rain" },
                { value: "vortex", label: "Vortex" },
              ]}
              onChange={set("scatter")}
            />
            <Segmented
              label="Order"
              value={q.stagger}
              options={[
                { value: "random", label: "Random" },
                { value: "radial", label: "From centre" },
                { value: "sweep", label: "Sweep" },
              ]}
              onChange={set("stagger")}
            />
            {q.stagger === "sweep" ? <Slider label="Sweep direction" value={q.sweepAngle} min={0} max={359} onChange={set("sweepAngle")} unit="°" /> : null}
            <Segmented
              label="Dissolve with"
              value={q.dissolveForce}
              options={[
                { value: "turbulence", label: "Swirl" },
                { value: "wind", label: "Wind" },
                { value: "explode", label: "Explode" },
                { value: "gravity", label: "Fall" },
              ]}
              onChange={set("dissolveForce")}
            />
            <Toggle label="Overshoot when landing" checked={q.overshoot} onChange={set("overshoot")} />
            <Slider label="Shimmer" value={q.shimmer} min={0} max={1} step={0.05} onChange={set("shimmer")} />
          </Section>
        </>
      ) : (
        <Section title="Emitter">
          <Segmented
            label="From"
            value={q.emitter}
            options={[
              { value: "point", label: "Point" },
              { value: "line", label: "Line" },
              { value: "area", label: "Everywhere" },
              { value: "ring", label: "Ring" },
            ]}
            onChange={set("emitter")}
          />
          {q.emitter !== "area" ? (
            <>
              <Slider label="Position X" value={q.ex} min={-600} max={600} onChange={set("ex")} unit="px" />
              <Slider label="Position Y" value={q.ey} min={-600} max={600} onChange={set("ey")} unit="px" />
            </>
          ) : null}
          {q.emitter === "line" || q.emitter === "ring" ? (
            <Slider label={q.emitter === "line" ? "Length" : "Radius"} value={q.ew} min={0} max={1200} onChange={set("ew")} unit="px" />
          ) : null}
          {q.emitter === "line" ? <Slider label="Line angle" value={q.eAngle} min={-180} max={180} onChange={set("eAngle")} unit="°" /> : null}
          <Slider label="Particles" value={q.count} min={1} max={EMIT_CAP} onChange={set("count")} />
          <Slider label="Min life" value={q.lifeMin} min={0.1} max={10} step={0.1} onChange={(v) => patch(layer.id, { lifeMin: v, lifeMax: Math.max(v, q.lifeMax) })} unit="s" />
          <Slider label="Max life" value={q.lifeMax} min={0.1} max={10} step={0.1} onChange={(v) => patch(layer.id, { lifeMax: v, lifeMin: Math.min(v, q.lifeMin) })} unit="s" />
          {q.mode === "burst" ? (
            <div className="grid gap-2">
              {q.bursts.map((b, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Slider label={`Burst ${i + 1} at`} value={b} min={0} max={0.95} step={0.05} onChange={(v) => patch(layer.id, { bursts: q.bursts.map((x, j) => (j === i ? v : x)) })} />
                  </div>
                  {q.bursts.length > 1 ? (
                    <button type="button" className="mb-1 cursor-pointer text-xs text-muted hover:text-fg" onClick={() => patch(layer.id, { bursts: q.bursts.filter((_, j) => j !== i) })}>
                      Remove
                    </button>
                  ) : null}
                </div>
              ))}
              {q.bursts.length < 6 ? (
                <button
                  type="button"
                  className="cursor-pointer justify-self-start font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg"
                  onClick={() => patch(layer.id, { bursts: [...q.bursts, Math.min(0.9, (q.bursts.at(-1) ?? 0) + 0.25)] })}
                >
                  + Add burst
                </button>
              ) : null}
              <Hint>Each burst fades out before the loop ends, so the loop never jumps.</Hint>
            </div>
          ) : null}
          <Slider label="Min speed" value={q.speedMin} min={0} max={800} onChange={(v) => patch(layer.id, { speedMin: v, speedMax: Math.max(v, q.speedMax) })} unit="px/s" />
          <Slider label="Max speed" value={q.speedMax} min={0} max={800} onChange={(v) => patch(layer.id, { speedMax: v, speedMin: Math.min(v, q.speedMin) })} unit="px/s" />
          <Slider label="Direction" value={q.direction} min={-180} max={180} onChange={set("direction")} unit="°" />
          <Slider label="Spread" value={q.spread} min={0} max={360} onChange={set("spread")} unit="°" />
        </Section>
      )}

      <Section title="Forces">
        <Slider label="Gravity" value={q.gravity} min={-600} max={600} onChange={set("gravity")} />
        <Slider label="Wind" value={q.wind} min={-400} max={400} onChange={set("wind")} />
        <Slider label="Gusts" value={q.gust} min={0} max={1} step={0.05} onChange={set("gust")} />
        <Slider label="Drag (below 0 speeds up)" value={q.drag} min={-2} max={5} step={0.05} onChange={set("drag")} />
        <Slider label="Turbulence" value={q.turbulence} min={0} max={400} onChange={set("turbulence")} />
        <Slider label="Turbulence size" value={q.turbulenceScale} min={20} max={600} onChange={set("turbulenceScale")} unit="px" />
        {emit ? <Slider label="Swirl" value={q.swirl} min={-3} max={3} step={0.05} onChange={set("swirl")} /> : null}
        <Slider label="Spin" value={q.spin} min={0} max={720} onChange={set("spin")} unit="°/s" />
      </Section>

      <Section title="Look">
        <Segmented
          label="Particle"
          value={q.look}
          options={[
            { value: "dot", label: "Dot" },
            { value: "square", label: "Square" },
            { value: "confetti", label: "Confetti" },
            { value: "petal", label: "Petal" },
            { value: "sparkle", label: "Sparkle" },
            { value: "streak", label: "Streak" },
          ]}
          onChange={set("look")}
        />
        <Slider label="Min size" value={q.sizeMin} min={0.3} max={40} step={0.1} onChange={(v) => patch(layer.id, { sizeMin: v, sizeMax: Math.max(v, q.sizeMax) })} unit="px" />
        <Slider label="Max size" value={q.sizeMax} min={0.3} max={60} step={0.1} onChange={(v) => patch(layer.id, { sizeMax: v, sizeMin: Math.min(v, q.sizeMin) })} unit="px" />
        <Segmented
          label="Size over life"
          value={q.sizeOverLife}
          options={[
            { value: "none", label: "Same" },
            { value: "grow", label: "Grow" },
            { value: "shrink", label: "Shrink" },
            { value: "pulse", label: "Pulse" },
          ]}
          onChange={set("sizeOverLife")}
        />
        <Slider label="Min opacity" value={q.opacityMin} min={0} max={1} step={0.05} onChange={(v) => patch(layer.id, { opacityMin: v, opacityMax: Math.max(v, q.opacityMax) })} />
        <Slider label="Max opacity" value={q.opacityMax} min={0.05} max={1} step={0.05} onChange={(v) => patch(layer.id, { opacityMax: v, opacityMin: Math.min(v, q.opacityMin) })} />
        {emit ? (
          <>
            <Slider label="Fade in" value={q.fadeIn} min={0} max={0.9} step={0.05} onChange={set("fadeIn")} />
            <Slider label="Fade out" value={q.fadeOut} min={0} max={0.9} step={0.05} onChange={set("fadeOut")} />
          </>
        ) : null}
        <Segmented
          label="Colour"
          value={q.colorMode}
          options={[
            { value: "palette", label: "Mix" },
            { value: "gradient", label: "Gradient" },
            ...(q.mode === "shape" && q.source.kind === "logo" ? [{ value: "source" as const, label: "Logo's own" }] : []),
          ]}
          onChange={set("colorMode")}
        />
        {q.colorMode !== "source" ? <ColorList colors={q.colors} onChange={set("colors")} /> : null}
        <Toggle label="Glow" checked={q.glow} onChange={set("glow")} />
        {q.glow ? <Hint>Glow doubles the number of shapes, so exported files get bigger.</Hint> : null}
        <Slider label="Seed" value={q.seed} min={1} max={999} onChange={set("seed")} />
      </Section>
    </>
  );
}
