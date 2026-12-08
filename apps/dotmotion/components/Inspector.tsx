"use client";
import { useState } from "react";
import { importParticlesConfig, SAMPLE_PARTICLES_JS } from "../lib/export/particles";
import { RED, SIZES } from "../lib/scene";
import { useStore } from "../lib/store";
import type { Layer, ParticlesParams, ShapeState } from "../lib/types";
import { SimInspector } from "./SimInspector";
import { ColorField, cx, Icons, Label, NumberField, Section, Segmented, Slider, TextField, Toggle } from "./controls";

export function SceneSettings() {
  const scene = useStore((s) => s.scene);
  const patch = useStore((s) => s.patchScene);
  return (
    <>
      <Section title="Canvas">
        <TextField label="Name" value={scene.name} onChange={(name) => patch({ name })} maxLength={40} />
        <div className="grid gap-1.5">
          <Label>Widget size</Label>
          <div className="flex flex-wrap gap-1">
            {SIZES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => patch({ width: s.width, height: s.height })}
                className={cx(
                  "cursor-pointer rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider",
                  scene.width === s.width && scene.height === s.height ? "border-fg bg-fg text-bg" : "border-line text-muted hover:text-fg"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Width" value={scene.width} min={50} max={2000} onChange={(width) => patch({ width })} />
          <NumberField label="Height" value={scene.height} min={50} max={2000} onChange={(height) => patch({ height })} />
        </div>
        <Slider label="Corner radius" value={scene.radius} min={0} max={Math.min(scene.width, scene.height) / 2} onChange={(radius) => patch({ radius })} unit="px" />
        <Toggle label="Transparent background" checked={scene.transparent} onChange={(transparent) => patch({ transparent })} />
        {!scene.transparent ? <ColorField label="Background" value={scene.background} onChange={(background) => patch({ background })} /> : null}
      </Section>
      <Section title="Timing">
        <Slider label="Loop length" value={scene.duration} min={1} max={12} step={0.5} onChange={(duration) => patch({ duration })} unit="s" />
        <Segmented
          label="Frame rate (GIF, video, Lottie)"
          value={String(scene.fps)}
          options={["24", "30", "60"].map((v) => ({ value: v, label: `${v} fps` }))}
          onChange={(v) => patch({ fps: Number(v) })}
        />
      </Section>
    </>
  );
}

function ImportConfig({ params, onImport }: { params: ParticlesParams; onImport: (p: ParticlesParams) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-2xl border border-dashed border-line px-3 py-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
      >
        Import a particles.js / tsParticles config…
      </button>
    );
  return (
    <div className="grid gap-2 rounded-2xl border border-line p-3">
      <Label htmlFor="pjs">Paste particles.js or tsParticles JSON</Label>
      <textarea
        id="pjs"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        spellCheck={false}
        className="rounded-xl border border-line bg-panel-2 p-2 font-mono text-[11px] text-fg outline-none focus:border-fg"
      />
      {error ? <p role="alert" className="text-xs text-accent">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            try {
              onImport(importParticlesConfig(text, params));
              setOpen(false);
              setError("");
            } catch {
              setError("That isn't valid JSON. Paste the whole config object.");
            }
          }}
          className="cursor-pointer rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-bg"
        >
          Import
        </button>
        <button type="button" onClick={() => setText(SAMPLE_PARTICLES_JS)} className="cursor-pointer rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg">
          Sample
        </button>
        <button type="button" onClick={() => setOpen(false)} className="cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function ColorList({ colors, onChange }: { colors: string[]; onChange: (c: string[]) => void }) {
  return (
    <div className="grid gap-2">
      {colors.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex-1">
            <ColorField label={`Color ${i + 1}`} value={c} onChange={(v) => onChange(colors.map((x, j) => (j === i ? v : x)))} />
          </div>
          {colors.length > 1 ? (
            <button type="button" aria-label={`Remove color ${i + 1}`} onClick={() => onChange(colors.filter((_, j) => j !== i))} className="cursor-pointer text-muted hover:text-fg">
              <Icons.X />
            </button>
          ) : null}
        </div>
      ))}
      {colors.length < 5 ? (
        <button type="button" onClick={() => onChange([...colors, RED])} className="w-fit cursor-pointer font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg">
          + Add color
        </button>
      ) : null}
    </div>
  );
}

function StateEditor({ title, value, onChange }: { title: string; value: ShapeState; onChange: (s: ShapeState) => void }) {
  const set = (k: keyof ShapeState) => (v: number) => onChange({ ...value, [k]: v });
  return (
    <div className="grid gap-3 rounded-2xl border border-line p-3">
      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-fg">{title}</div>
      <Slider label="X" value={value.x} min={-400} max={400} onChange={set("x")} unit="px" />
      <Slider label="Y" value={value.y} min={-400} max={400} onChange={set("y")} unit="px" />
      <Slider label="Scale" value={value.scale} min={0} max={4} step={0.05} onChange={set("scale")} />
      <Slider label="Rotate" value={value.rotate} min={-720} max={720} onChange={set("rotate")} unit="°" />
      <Slider label="Opacity" value={value.opacity} min={0} max={1} step={0.05} onChange={set("opacity")} />
    </div>
  );
}

function Params({ layer }: { layer: Layer }) {
  const patch = useStore((s) => s.patchParams);
  const set = (k: string) => (v: unknown) => patch(layer.id, { [k]: v });

  switch (layer.type) {
    case "particles": {
      const q = layer.params;
      return (
        <>
          <Section title="Particles">
            <ImportConfig params={q} onImport={(p) => patch(layer.id, p)} />
            <Segmented
              label="Motion"
              value={q.motion}
              options={[
                { value: "drift", label: "Drift" },
                { value: "rise", label: "Rise" },
                { value: "fall", label: "Fall" },
                { value: "orbit", label: "Orbit" },
                { value: "twinkle", label: "Twinkle" },
              ]}
              onChange={set("motion")}
            />
            <Slider label="Count" value={q.count} min={1} max={200} onChange={set("count")} />
            <Slider label="Speed (laps per loop)" value={q.speed} min={1} max={5} onChange={set("speed")} />
            {q.motion === "drift" ? <Slider label="Wander" value={q.spread} min={2} max={120} onChange={set("spread")} unit="px" /> : null}
            <Slider label="Min size" value={q.sizeMin} min={0.3} max={20} step={0.1} onChange={(v) => patch(layer.id, { sizeMin: v, sizeMax: Math.max(v, q.sizeMax) })} />
            <Slider label="Max size" value={q.sizeMax} min={0.3} max={30} step={0.1} onChange={(v) => patch(layer.id, { sizeMax: v, sizeMin: Math.min(v, q.sizeMin) })} />
            <Slider label="Min opacity" value={q.opacityMin} min={0} max={1} step={0.05} onChange={set("opacityMin")} />
            <Slider label="Max opacity" value={q.opacityMax} min={0.05} max={1} step={0.05} onChange={set("opacityMax")} />
            <Segmented label="Shape" value={q.shape} options={[{ value: "circle", label: "Circle" }, { value: "square", label: "Square" }]} onChange={set("shape")} />
            <ColorList colors={q.colors} onChange={set("colors")} />
            <Slider label="Seed" value={q.seed} min={1} max={999} onChange={set("seed")} />
          </Section>
          <Section title="Links">
            <Toggle label="Connect nearby particles" checked={q.links} onChange={set("links")} />
            {q.links ? (
              <>
                <Slider label="Distance" value={q.linkDistance} min={10} max={250} onChange={set("linkDistance")} unit="px" />
                <Slider label="Opacity" value={q.linkOpacity} min={0.05} max={1} step={0.05} onChange={set("linkOpacity")} />
                <Slider label="Width" value={q.linkWidth} min={0.25} max={4} step={0.25} onChange={set("linkWidth")} unit="px" />
                <ColorField label="Color" value={q.linkColor} onChange={set("linkColor")} />
              </>
            ) : null}
          </Section>
        </>
      );
    }
    case "dotText": {
      const q = layer.params;
      return (
        <Section title="Dot text">
          <TextField label="Text (A–Z, 0–9, : . % ° ♥ …)" value={q.text} onChange={set("text")} maxLength={24} />
          <Segmented
            label="Effect"
            value={q.effect}
            options={[
              { value: "static", label: "None" },
              { value: "type", label: "Type" },
              { value: "scan", label: "Scan" },
              { value: "wave", label: "Wave" },
              { value: "blink", label: "Blink :" },
              { value: "pulse", label: "Pulse" },
              { value: "glitch", label: "Glitch" },
            ]}
            onChange={set("effect")}
          />
          <Slider label="Dot size" value={q.dotSize} min={0.5} max={12} step={0.1} onChange={set("dotSize")} unit="px" />
          <Slider label="Dot spacing" value={q.pitch} min={2} max={30} step={0.5} onChange={set("pitch")} unit="px" />
          <ColorField label="Color" value={q.color} onChange={set("color")} />
          <Toggle label="Show unlit dots" checked={q.showOff} onChange={set("showOff")} />
          {q.showOff ? <ColorField label="Unlit color" value={q.offColor} onChange={set("offColor")} /> : null}
          {q.effect === "glitch" ? <Slider label="Seed" value={q.seed} min={1} max={999} onChange={set("seed")} /> : null}
        </Section>
      );
    }
    case "dotRing": {
      const q = layer.params;
      return (
        <Section title="Dot ring">
          <Segmented
            label="Mode"
            value={q.mode}
            options={[
              { value: "fill", label: "Fill" },
              { value: "spin", label: "Spin" },
              { value: "loader", label: "Loader" },
              { value: "countdown", label: "Countdown" },
            ]}
            onChange={set("mode")}
          />
          {q.mode === "fill" ? <Slider label="Value" value={q.value} min={0} max={1} step={0.01} onChange={set("value")} /> : null}
          {q.mode === "spin" ? <Slider label="Tail" value={q.tail} min={1} max={q.dots} onChange={set("tail")} unit=" dots" /> : null}
          <Slider label="Dots" value={q.dots} min={6} max={120} onChange={set("dots")} />
          <Slider label="Radius" value={q.radius} min={10} max={400} onChange={set("radius")} unit="px" />
          <Slider label="Dot size" value={q.dotSize} min={0.5} max={20} step={0.5} onChange={set("dotSize")} unit="px" />
          <ColorField label="Color" value={q.color} onChange={set("color")} />
          <Toggle label="Show track" checked={q.showTrack} onChange={set("showTrack")} />
          {q.showTrack ? <ColorField label="Track color" value={q.trackColor} onChange={set("trackColor")} /> : null}
        </Section>
      );
    }
    case "ripple": {
      const q = layer.params;
      return (
        <Section title="Glyph pulse">
          <Slider label="Rings" value={q.rings} min={1} max={8} onChange={set("rings")} />
          <Slider label="Max radius" value={q.maxRadius} min={20} max={600} onChange={set("maxRadius")} unit="px" />
          <Slider label="Line width" value={q.strokeWidth} min={0.5} max={12} step={0.5} onChange={set("strokeWidth")} unit="px" />
          <ColorField label="Color" value={q.color} onChange={set("color")} />
          <Toggle label="Center dot" checked={q.centerDot} onChange={set("centerDot")} />
          {q.centerDot ? <Slider label="Center size" value={q.centerSize} min={2} max={80} onChange={set("centerSize")} unit="px" /> : null}
        </Section>
      );
    }
    case "bars": {
      const q = layer.params;
      return (
        <Section title="Equalizer">
          <Segmented label="Style" value={q.style} options={[{ value: "dots", label: "Dots" }, { value: "bars", label: "Bars" }]} onChange={set("style")} />
          <Slider label="Count" value={q.count} min={1} max={48} onChange={set("count")} />
          <Slider label="Width" value={q.barWidth} min={2} max={40} onChange={set("barWidth")} unit="px" />
          <Slider label="Gap" value={q.gap} min={0} max={30} onChange={set("gap")} unit="px" />
          <Slider label="Min height" value={q.minHeight} min={0} max={q.maxHeight} onChange={set("minHeight")} unit="px" />
          <Slider label="Max height" value={q.maxHeight} min={10} max={600} onChange={set("maxHeight")} unit="px" />
          <ColorField label="Color" value={q.color} onChange={set("color")} />
          <Slider label="Seed" value={q.seed} min={1} max={999} onChange={set("seed")} />
        </Section>
      );
    }
    case "dotGrid": {
      const q = layer.params;
      return (
        <Section title="Dot grid">
          <Segmented
            label="Effect"
            value={q.effect}
            options={[
              { value: "ripple", label: "Ripple" },
              { value: "wave", label: "Wave" },
              { value: "diagonal", label: "Diagonal" },
              { value: "noise", label: "Noise" },
              { value: "breathe", label: "Breathe" },
            ]}
            onChange={set("effect")}
          />
          <Slider label="Columns" value={q.cols} min={1} max={60} onChange={set("cols")} />
          <Slider label="Rows" value={q.rows} min={1} max={60} onChange={set("rows")} />
          <Slider label="Spacing" value={q.spacing} min={4} max={80} onChange={set("spacing")} unit="px" />
          <Slider label="Dot size" value={q.dotSize} min={0.5} max={20} step={0.5} onChange={set("dotSize")} unit="px" />
          <Slider label="Size change" value={q.amount} min={0} max={1} step={0.05} onChange={set("amount")} />
          <ColorField label="Color" value={q.color} onChange={set("color")} />
        </Section>
      );
    }
    case "shape": {
      const q = layer.params;
      return (
        <Section title="Shape">
          <Segmented
            label="Shape"
            value={q.kind}
            options={[
              { value: "circle", label: "Circle" },
              { value: "ring", label: "Ring" },
              { value: "rect", label: "Square" },
              { value: "line", label: "Line" },
            ]}
            onChange={set("kind")}
          />
          <Slider label="Width" value={q.width} min={2} max={800} onChange={set("width")} unit="px" />
          {q.kind === "rect" ? (
            <>
              <Slider label="Height" value={q.height} min={2} max={800} onChange={set("height")} unit="px" />
              <Slider label="Corner radius" value={q.radius} min={0} max={200} onChange={set("radius")} unit="px" />
            </>
          ) : null}
          {q.kind === "ring" || q.kind === "line" ? <Slider label="Line width" value={q.strokeWidth} min={0.5} max={30} step={0.5} onChange={set("strokeWidth")} unit="px" /> : null}
          <ColorField label="Color" value={q.color} onChange={set("color")} />
          <Segmented
            label="Easing"
            value={q.easing}
            options={[
              { value: "linear", label: "Linear" },
              { value: "easeInOut", label: "In-out" },
              { value: "easeOut", label: "Out" },
              { value: "easeIn", label: "In" },
              { value: "back", label: "Back" },
            ]}
            onChange={set("easing")}
          />
          <Segmented label="Repeat" value={q.mode} options={[{ value: "yoyo", label: "There & back" }, { value: "loop", label: "Restart" }]} onChange={set("mode")} />
          <StateEditor title="From" value={q.from} onChange={set("from")} />
          <StateEditor title="To" value={q.to} onChange={set("to")} />
        </Section>
      );
    }
    case "sim":
      return <SimInspector layer={layer} />;
  }
}

export function LayerSettings({ layer }: { layer: Layer }) {
  const patch = useStore((s) => s.patchLayer);
  return (
    <>
      <Section title="Layer">
        <TextField label="Name" value={layer.name} onChange={(name) => patch(layer.id, { name })} maxLength={40} />
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Offset X" value={layer.x} min={-2000} max={2000} onChange={(x) => patch(layer.id, { x })} />
          <NumberField label="Offset Y" value={layer.y} min={-2000} max={2000} onChange={(y) => patch(layer.id, { y })} />
        </div>
        <Slider label="Opacity" value={layer.opacity} min={0} max={1} step={0.05} onChange={(opacity) => patch(layer.id, { opacity })} />
      </Section>
      <Params layer={layer} />
    </>
  );
}
