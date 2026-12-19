"use client";
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { bake, keyframeCount } from "../lib/bake";
import { bytes, componentName, prettyBytes, toHtml, toReact, toReactNative, toSvg } from "../lib/export/code";
import { lottieUsage, toLottie } from "../lib/export/lottie";
import { toTsParticlesOptions, tsParticlesComponent } from "../lib/export/particles";
import { clock } from "../lib/clock";
import { download, exportGif, exportPng, exportSpriteSheet, exportVideo, videoSupport } from "../lib/export/raster";
import { liveConfig, toLiveNative, toLiveReact } from "../lib/export/live";
import { slug } from "../lib/export/tree";
import type { Interaction } from "../lib/sim/live/core";
import { mountCanvas, type Mounted, type MountOptions } from "../lib/sim/live/web";
import { defaultPointsFor } from "../lib/sim/prims";
import { useStore } from "../lib/store";
import type { Baked, Layer, Scene } from "../lib/types";
import { cx, Icons, Label, Segmented, Slider, TextField } from "./controls";

const TsParticlesPreview = lazy(() => import("./TsParticlesPreview"));

type SimLayer = Extract<Layer, { type: "sim" }>;

type Format = "live" | "react" | "native" | "svg" | "lottie" | "html" | "gif" | "video" | "png" | "particles";

const FORMATS: { id: Format; label: string; sub: string }[] = [
  { id: "live", label: "Live component", sub: "Next.js · React Native" },
  { id: "react", label: "React / Next.js", sub: ".tsx component" },
  { id: "native", label: "React Native", sub: "Expo .tsx" },
  { id: "svg", label: "Animated SVG", sub: ".svg file" },
  { id: "lottie", label: "Lottie", sub: ".json" },
  { id: "html", label: "HTML", sub: "standalone page" },
  { id: "gif", label: "GIF", sub: "image" },
  { id: "video", label: "Video", sub: "mp4 / webm" },
  { id: "png", label: "PNG", sub: "frame · sprite sheet" },
  { id: "particles", label: "Interactive", sub: "tsParticles" },
];

/* ---------- small pieces ---------- */

function useBlobUrl(content: string | null, type: string) {
  const url = useMemo(() => (content ? URL.createObjectURL(new Blob([content], { type })) : null), [content, type]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

function CopyBtn({ text, label = "Copy code" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {}
      }}
      className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
    >
      {done ? <Icons.Check /> : <Icons.Copy />}
      {done ? "Copied" : label}
    </button>
  );
}

function DownloadBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex cursor-pointer items-center gap-1.5 rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-bg"
    >
      <Icons.Download />
      {label}
    </button>
  );
}

const MAX_SHOWN = 24_000;
function Code({ code, title }: { code: string; title: string }) {
  const shown = code.length > MAX_SHOWN ? code.slice(0, MAX_SHOWN) : code;
  return (
    <div className="grid min-h-0 gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[10px] uppercase tracking-wider text-muted">{title}</span>
        <span className="font-mono text-[10px] text-muted">
          {code.split("\n").length} lines · {prettyBytes(bytes(code))}
        </span>
      </div>
      <pre className="max-h-[300px] overflow-auto rounded-2xl border border-line bg-[#050505] p-3 font-mono text-[11px] leading-relaxed text-[#cfcfcf]">
        {shown}
        {shown !== code ? `\n\n… ${prettyBytes(bytes(code) - bytes(shown))} more — copy or download for the whole file.` : ""}
      </pre>
    </div>
  );
}

function PreviewBox({ children, scene, label }: { children: React.ReactNode; scene: Scene; label: string }) {
  return (
    <figure className="grid gap-2">
      <div className="dm-checker relative mx-auto w-full overflow-hidden rounded-2xl" style={{ aspectRatio: `${scene.width}/${scene.height}`, maxWidth: Math.min(scene.width, 420) }}>
        {children}
      </div>
      <figcaption className="text-center font-mono text-[10px] uppercase tracking-wider text-muted">{label}</figcaption>
    </figure>
  );
}

function SvgPreview({ svg, scene, label }: { svg: string; scene: Scene; label: string }) {
  const url = useBlobUrl(svg, "image/svg+xml");
  return (
    <PreviewBox scene={scene} label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={`${scene.name} animated SVG`} className="absolute inset-0 h-full w-full" /> : null}
    </PreviewBox>
  );
}

function LottiePreview({ data, scene }: { data: object; scene: Scene }) {
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let anim: { destroy: () => void } | null = null;
    let alive = true;
    import("lottie-web")
      .then(({ default: lottie }) => {
        if (!alive || !ref.current) return;
        ref.current.innerHTML = "";
        anim = lottie.loadAnimation({ container: ref.current, renderer: "svg", loop: true, autoplay: true, animationData: structuredClone(data) });
      })
      .catch((e) => setErr(String(e)));
    return () => {
      alive = false;
      anim?.destroy();
    };
  }, [data]);
  return (
    <PreviewBox scene={scene} label={err || "Playing with lottie-web"}>
      <div ref={ref} className="absolute inset-0" />
    </PreviewBox>
  );
}

/* ---------- Dialog ---------- */

export function ExportDialog() {
  const open = useStore((s) => s.exportOpen);
  const setOpen = useStore((s) => s.setExportOpen);
  const liveScene = useStore((s) => s.scene);
  const scene = useDeferredValue(liveScene);
  const ref = useRef<HTMLDialogElement>(null);
  // Scenes with a Simulation layer open on the Live component
  const [chosen, setFormat] = useState<Format>(() => (useStore.getState().scene.layers.some((l) => l.type === "sim") ? "live" : "react"));
  const [tolerance, setTolerance] = useState(1);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const baked: Baked | null = useMemo(() => (open ? bake(scene, { tolerance }) : null), [open, scene, tolerance]);
  const particleLayers = scene.layers.filter((l): l is Extract<Layer, { type: "particles" }> => l.type === "particles");
  const simLayers = scene.layers.filter((l): l is SimLayer => l.type === "sim");
  const format: Format = chosen === "live" && !simLayers.length ? "react" : chosen;

  return (
    <dialog
      ref={ref}
      onClose={() => setOpen(false)}
      onCancel={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      aria-labelledby="export-title"
      className="m-auto h-[min(860px,calc(100dvh-2rem))] w-[min(1100px,calc(100vw-2rem))] overflow-hidden rounded-[28px] border border-line bg-panel p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      {open && baked ? (
        <div className="grid h-full grid-rows-[auto_1fr] md:grid-cols-[220px_1fr] md:grid-rows-1">
          <nav aria-label="Export formats" className="flex gap-1 overflow-x-auto border-b border-line p-3 md:flex-col md:overflow-visible md:border-b-0 md:border-r">
            <h2 id="export-title" className="hidden px-2 pb-3 pt-1 font-dot text-xl font-bold uppercase md:block">
              Export
            </h2>
            {FORMATS.filter((f) => (f.id !== "particles" || particleLayers.length) && (f.id !== "live" || simLayers.length)).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                aria-current={format === f.id ? "page" : undefined}
                className={cx(
                  "grid shrink-0 cursor-pointer rounded-2xl px-3 py-2 text-left transition-colors",
                  format === f.id ? "bg-fg text-bg" : "text-fg hover:bg-panel-2"
                )}
              >
                <span className="text-sm font-medium">{f.label}</span>
                <span className={cx("font-mono text-[10px] uppercase tracking-wider", format === f.id ? "text-bg/60" : "text-muted")}>{f.sub}</span>
              </button>
            ))}
          </nav>

          <div className="relative grid min-h-0 content-start gap-5 overflow-y-auto p-5">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-panel-2 hover:text-fg"
            >
              <Icons.X />
            </button>
            <FormatPanel format={format} scene={scene} baked={baked} particleLayers={particleLayers} simLayers={simLayers} />
            {["react", "native", "svg", "lottie", "html"].includes(format) ? (
              <div className="grid gap-3 rounded-2xl border border-line p-4">
                <Slider label="Smoothness ↔ file size" value={tolerance} min={0.5} max={4} step={0.25} onChange={setTolerance} unit="×" />
                <p className="text-xs text-muted">
                  {baked.prims.length} shapes · {keyframeCount(baked).toLocaleString()} keyframes. Higher values drop more in-between keyframes for smaller
                  files. Dense particle links cost the most.
                </p>
                {scene.layers.some((l) => l.type === "sim" && l.visible) && keyframeCount(baked) > 50_000 ? (
                  <p role="alert" className="rounded-xl border border-line bg-panel-2 p-3 text-xs text-fg">
                    This animation has {keyframeCount(baked).toLocaleString()} keyframes — the file will be large. Lower the particle count or
                    density, or export GIF/video.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

function FormatPanel({
  format,
  scene,
  baked,
  particleLayers,
  simLayers,
}: {
  format: Format;
  scene: Scene;
  baked: Baked;
  particleLayers: Extract<Layer, { type: "particles" }>[];
  simLayers: SimLayer[];
}) {
  const C = componentName(scene.name);
  const file = slug(scene.name);
  const svg = useMemo(() => toSvg(baked), [baked]);

  switch (format) {
    case "react": {
      const code = toReact(baked);
      return (
        <>
          <Header title="React component" desc={<>Drop <code>{C}.tsx</code> into <code>components/</code>. Pure SVG — no dependencies, works in Server and Client Components of Next.js.</>} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <SvgPreview svg={svg} scene={scene} label="The exported markup, playing" />
            <div className="grid content-start gap-3">
              <div className="flex flex-wrap gap-2">
                <CopyBtn text={code} />
                <DownloadBtn label={`${C}.tsx`} onClick={() => download(code, `${C}.tsx`)} />
              </div>
              <Code code={`import { ${C} } from "./${C}";\n\nexport default function Page() {\n  return <${C} className="w-64 h-auto" />;\n}`} title="Usage" />
            </div>
          </div>
          <Code code={code} title={`${C}.tsx`} />
        </>
      );
    }
    case "native": {
      const code = toReactNative(baked);
      return (
        <>
          <Header title="React Native" desc={<>For Expo and React Native, using <code>react-native-svg</code> and the built-in Animated API. Runs in Expo Go. Install with <code>npx expo install react-native-svg</code>.</>} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <SvgPreview svg={svg} scene={scene} label="Same keyframes, shown as SVG" />
            <div className="grid content-start gap-3">
              <div className="flex flex-wrap gap-2">
                <CopyBtn text={code} />
                <DownloadBtn label={`${C}.tsx`} onClick={() => download(code, `${C}.tsx`)} />
              </div>
              <Code code={`import { ${C} } from "./${C}";\n\n<${C} width={180} />`} title="Usage" />
              <p className="text-xs text-muted">Prefer Lottie on mobile for very large animations — it plays natively.</p>
            </div>
          </div>
          <Code code={code} title={`${C}.tsx`} />
        </>
      );
    }
    case "svg":
      return (
        <>
          <Header title="Animated SVG" desc="A single .svg file that animates by itself (SMIL). Works as <img src>, CSS background, inline markup, in Figma imports as a still, and in every modern browser." />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <SvgPreview svg={svg} scene={scene} label={`${file}.svg in an <img> tag`} />
            <div className="grid content-start gap-3">
              <div className="flex flex-wrap gap-2">
                <CopyBtn text={svg} label="Copy SVG" />
                <DownloadBtn label={`${file}.svg`} onClick={() => download(svg, `${file}.svg`, "image/svg+xml")} />
              </div>
              <Code code={`<img src="/${file}.svg" width="${scene.width}" height="${scene.height}" alt="${scene.name}" />`} title="Usage" />
            </div>
          </div>
          <Code code={svg} title={`${file}.svg`} />
        </>
      );
    case "lottie": {
      const data = toLottie(baked);
      const json = JSON.stringify(data);
      const usage = lottieUsage(C, `${file}.json`);
      return (
        <>
          <Header title="Lottie JSON" desc="Plays natively on web, iOS, Android and React Native, and opens in LottieFiles and After Effects (Bodymovin)." />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <LottiePreview data={data} scene={scene} />
            <div className="grid content-start gap-3">
              <div className="flex flex-wrap gap-2">
                <CopyBtn text={json} label="Copy JSON" />
                <DownloadBtn label={`${file}.json`} onClick={() => download(json, `${file}.json`, "application/json")} />
              </div>
              <Code code={usage.web} title="Next.js / React" />
              <Code code={usage.native} title="Expo / React Native" />
            </div>
          </div>
          <Code code={json} title={`${file}.json (${data.layers.length} layers, ${data.op} frames)`} />
        </>
      );
    }
    case "html": {
      const html = toHtml(baked);
      return (
        <>
          <Header title="Standalone HTML" desc="One file with the animation and a play/pause button. Open it in any browser — nothing else needed." />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <PreviewBox scene={scene} label={`${file}.html`}>
              <iframe title="HTML export preview" srcDoc={html} sandbox="allow-scripts" className="absolute inset-0 h-full w-full border-0" />
            </PreviewBox>
            <div className="flex flex-wrap content-start gap-2">
              <CopyBtn text={html} label="Copy HTML" />
              <DownloadBtn label={`${file}.html`} onClick={() => download(html, `${file}.html`, "text/html")} />
            </div>
          </div>
          <Code code={html} title={`${file}.html`} />
        </>
      );
    }
    case "gif":
      return <GifPanel scene={scene} file={file} Header={Header} />;
    case "video":
      return <VideoPanel scene={scene} file={file} Header={Header} />;
    case "png":
      return <PngPanel scene={scene} file={file} Header={Header} />;
    case "particles":
      return <ParticlesPanel scene={scene} layers={particleLayers} Header={Header} />;
    case "live":
      return <LivePanel scene={scene} layers={simLayers} />;
  }
}

type HeaderT = (p: { title: string; desc: React.ReactNode }) => React.ReactNode;

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="grid gap-1.5" role="status">
      <div className="h-2 overflow-hidden rounded-full bg-panel-2">
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${value * 100}%` }} />
      </div>
      <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{label}</span>
    </div>
  );
}

function GifPanel({ scene, file, Header }: { scene: Scene; file: string; Header: HeaderT }) {
  const [scale, setScale] = useState("1");
  const [fps, setFps] = useState("24");
  const [busy, setBusy] = useState(0);
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  return (
    <>
      <Header title="GIF" desc="An animated image for chats, docs and READMEs. GIF has 256 colors and no soft transparency, so SVG or Lottie look sharper." />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <Segmented label="Size" value={scale} options={[{ value: "0.5", label: "½×" }, { value: "1", label: "1×" }, { value: "2", label: "2×" }]} onChange={setScale} />
          <Segmented label="Frame rate" value={fps} options={["12", "24", "30"].map((v) => ({ value: v, label: `${v} fps` }))} onChange={setFps} />
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
            {Math.round(scene.width * Number(scale))}×{Math.round(scene.height * Number(scale))} · {Math.round(scene.duration * Number(fps))} frames
          </p>
          {busy ? (
            <Progress value={busy} label="Rendering frames…" />
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  setBusy(0.01);
                  const blob = await exportGif(scene, { scale: Number(scale), fps: Number(fps) }, (d, t) => setBusy(Math.max(0.01, d / t)));
                  setResult({ blob, url: URL.createObjectURL(blob) });
                  setBusy(0);
                }}
                className="cursor-pointer rounded-full bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white"
              >
                {result ? "Render again" : "Render GIF"}
              </button>
              {result ? <DownloadBtn label={`${file}.gif · ${prettyBytes(result.blob.size)}`} onClick={() => download(result.blob, `${file}.gif`)} /> : null}
            </div>
          )}
        </div>
        {result ? (
          <PreviewBox scene={scene} label="Your GIF">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.url} alt={`${scene.name} GIF`} className="absolute inset-0 h-full w-full" />
          </PreviewBox>
        ) : null}
      </div>
    </>
  );
}

function PngPanel({ scene, file, Header }: { scene: Scene; file: string; Header: HeaderT }) {
  const [mode, setMode] = useState<"frame" | "sheet">("frame");
  const [scale, setScale] = useState("1");
  const [fps, setFps] = useState("24");
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; blob: Blob; atlas?: object; label: string; width: number; height: number } | null>(null);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);
  const frames = Math.max(1, Math.round(scene.duration * Number(fps)));
  const name = mode === "frame" ? `${file}-frame.png` : `${file}-sheet.png`;

  async function render() {
    setError("");
    setBusy(0.01);
    try {
      if (mode === "frame") {
        const blob = await exportPng(scene, { scale: Number(scale), phase: clock.phase });
        setResult({ blob, url: URL.createObjectURL(blob), label: `Frame at ${(clock.phase * scene.duration).toFixed(2)}s`, width: scene.width, height: scene.height });
      } else {
        const sheet = await exportSpriteSheet(scene, { scale: Number(scale), fps: Number(fps), maxWidth: 4096, image: name }, (d, t) => setBusy(Math.max(0.01, d / t)));
        setResult({ blob: sheet.blob, url: URL.createObjectURL(sheet.blob), atlas: sheet.atlas, label: `${sheet.frames} frames in ${sheet.cols} × ${sheet.rows}, ${sheet.width}×${sheet.height}`, width: Math.max(420, sheet.width), height: Math.max(420, sheet.width) * sheet.height / sheet.width });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rendering failed.");
    }
    setBusy(0);
  }

  return (
    <>
      <Header title="PNG" desc="A still of the frame under the playhead, or every frame of the loop in one sprite sheet with a JSON atlas that Phaser, PixiJS and TexturePacker read. Transparent scenes stay transparent." />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <Segmented label="Export" value={mode} options={[{ value: "frame", label: "Current frame" }, { value: "sheet", label: "Sprite sheet" }]} onChange={(v) => { setMode(v); setResult(null); }} />
          <Segmented label="Size" value={scale} options={[{ value: "0.5", label: "½×" }, { value: "1", label: "1×" }, { value: "2", label: "2×" }, { value: "3", label: "3×" }]} onChange={setScale} />
          {mode === "sheet" && <Segmented label="Frame rate" value={fps} options={["12", "24", "30", "60"].map((v) => ({ value: v, label: `${v} fps` }))} onChange={setFps} />}
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
            {Math.round(scene.width * Number(scale))}×{Math.round(scene.height * Number(scale))}{mode === "sheet" ? ` · ${frames} frames, rows up to 4096 px wide` : " · pause and scrub to pick the frame"}
          </p>
          {error ? <p className="text-sm text-accent" role="alert">{error}</p> : null}
          {busy ? (
            <Progress value={busy} label={mode === "sheet" ? "Rendering frames…" : "Rendering…"} />
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void render()} className="cursor-pointer rounded-full bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white">
                {result ? "Render again" : mode === "frame" ? "Render frame" : "Render sprite sheet"}
              </button>
              {result ? <DownloadBtn label={`${name} · ${prettyBytes(result.blob.size)}`} onClick={() => download(result.blob, name)} /> : null}
              {result?.atlas ? <DownloadBtn label={`${file}-sheet.json`} onClick={() => download(JSON.stringify(result.atlas, null, 2), `${file}-sheet.json`, "application/json")} /> : null}
            </div>
          )}
        </div>
        {result ? (
          <PreviewBox scene={{ ...scene, width: result.width, height: result.height }} label={result.label}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.url} alt={`${scene.name} ${mode === "frame" ? "frame" : "sprite sheet"}`} className="absolute inset-0 h-full w-full object-contain" />
          </PreviewBox>
        ) : null}
      </div>
    </>
  );
}

function VideoPanel({ scene, file, Header }: { scene: Scene; file: string; Header: HeaderT }) {
  const [scale, setScale] = useState("1");
  const [loops, setLoops] = useState("2");
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; blob: Blob; ext: string } | null>(null);
  const mime = useMemo(() => (typeof window === "undefined" ? null : videoSupport()), []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  return (
    <>
      <Header
        title="Video"
        desc={<>Records the animation in real time ({mime?.includes("mp4") ? "MP4" : "WebM"} in this browser). Takes {Number(loops) * scene.duration}s. Transparent backgrounds become black.</>}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <Segmented label="Size" value={scale} options={[{ value: "1", label: "1×" }, { value: "2", label: "2×" }, { value: "3", label: "3×" }]} onChange={setScale} />
          <Segmented label="Length" value={loops} options={["1", "2", "3", "5"].map((v) => ({ value: v, label: `${v} loop${v === "1" ? "" : "s"}` }))} onChange={setLoops} />
          {!mime ? <p className="text-sm text-accent">This browser can&apos;t record video. Try Chrome, Edge, Firefox or Safari.</p> : null}
          {error ? <p role="alert" className="text-sm text-accent">{error}</p> : null}
          {busy ? (
            <Progress value={busy} label="Recording…" />
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!mime}
                onClick={async () => {
                  setError("");
                  setBusy(0.01);
                  try {
                    const r = await exportVideo(scene, { scale: Number(scale), fps: scene.fps, loops: Number(loops) }, (d, t) => setBusy(Math.max(0.01, d / t)));
                    setResult({ ...r, url: URL.createObjectURL(r.blob) });
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Recording failed.");
                  }
                  setBusy(0);
                }}
                className="cursor-pointer rounded-full bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white disabled:opacity-40"
              >
                {result ? "Record again" : "Record video"}
              </button>
              {result ? (
                <DownloadBtn label={`${file}.${result.ext} · ${prettyBytes(result.blob.size)}`} onClick={() => download(result.blob, `${file}.${result.ext}`)} />
              ) : null}
            </div>
          )}
        </div>
        {result ? (
          <PreviewBox scene={scene} label="Your video">
            <video src={result.url} autoPlay loop muted playsInline controls className="absolute inset-0 h-full w-full" />
          </PreviewBox>
        ) : null}
      </div>
    </>
  );
}

function ParticlesPanel({ scene, layers, Header }: { scene: Scene; layers: Extract<Layer, { type: "particles" }>[]; Header: HeaderT }) {
  const [id, setId] = useState(layers[0]?.id);
  const layer = layers.find((l) => l.id === id) ?? layers[0];
  const bg = scene.transparent ? null : scene.background;
  const options = useMemo(() => toTsParticlesOptions(layer.params, bg), [layer.params, bg]);
  const name = componentName(`${scene.name} particles`);
  const code = tsParticlesComponent(name, layer.params, bg);
  return (
    <>
      <Header
        title="Interactive particles"
        desc={<>The particle layer as a live tsParticles (the successor of particles.js) component: hover to connect, click to add particles. It moves freely instead of looping, so it can&apos;t be a file — use it on websites.</>}
      />
      {layers.length > 1 ? (
        <Segmented label="Layer" value={layer.id} options={layers.map((l) => ({ value: l.id, label: l.name }))} onChange={setId} />
      ) : null}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <PreviewBox scene={scene} label="Live — move your mouse over it">
          <Suspense fallback={null}><TsParticlesPreview key={JSON.stringify(options)} options={options} /></Suspense>
        </PreviewBox>
        <div className="grid content-start gap-3">
          <div className="flex flex-wrap gap-2">
            <CopyBtn text={code} />
            <DownloadBtn label={`${name}.tsx`} onClick={() => download(code, `${name}.tsx`)} />
            <CopyBtn text={JSON.stringify(options, null, 2)} label="Copy config" />
          </div>
          <Label>Install</Label>
          <Code code="npm i @tsparticles/react @tsparticles/slim @tsparticles/engine" title="Terminal" />
        </div>
      </div>
      <Code code={code} title={`${name}.tsx`} />
    </>
  );
}

function Header({ title, desc }: { title: string; desc: React.ReactNode }) {
  return (
    <div className="grid gap-1 pr-10">
      <h3 className="font-dot text-2xl font-bold uppercase">{title}</h3>
      <p className="max-w-2xl text-sm text-muted">{desc}</p>
    </div>
  );
}

/* ---------- Live component ---------- */

/** The exported runtime, running here: what you try is what you ship. */
function LiveCanvas({ config, opts }: { config: ReturnType<typeof liveConfig>; opts: MountOptions }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Mounted | null>(null);
  const optsRef = useRef(opts);
  useEffect(() => {
    if (!ref.current) return;
    const m = mountCanvas(ref.current, config, optsRef.current);
    live.current = m;
    return () => m.destroy();
  }, [config]);
  useEffect(() => {
    optsRef.current = opts;
    live.current?.update(opts);
  }, [opts]);
  return <canvas ref={ref} className="absolute inset-0 block size-full" style={{ touchAction: "pan-y" }} aria-label="Live preview — move the pointer over it, click to replay" />;
}

function LivePanel({ scene, layers }: { scene: Scene; layers: SimLayer[] }) {
  const [id, setId] = useState(layers[0]?.id);
  const layer = layers.find((l) => l.id === id) ?? layers[0];
  const [platform, setPlatform] = useState<"next" | "native">("next");
  const [interaction, setInteraction] = useState<Interaction>("repel");
  const [strength, setStrength] = useState(2400);
  const [radius, setRadius] = useState(90);
  const [speed, setSpeed] = useState(1);
  const [text, setText] = useState("");
  const textShape = layer.params.mode === "shape" && layer.params.source.kind === "text";

  const config = useMemo(() => liveConfig(scene, layer, layer.params.mode === "shape" ? defaultPointsFor(layer.params) : null), [scene, layer]);
  const opts = useMemo<MountOptions>(
    () => ({ interaction, strength, radius, speed, ...(textShape && text ? { text } : {}) }),
    [interaction, strength, radius, speed, text, textShape]
  );
  const C = componentName(scene.name);
  const code = useMemo(() => (platform === "next" ? toLiveReact(scene, config) : toLiveNative(scene, config)), [platform, scene, config]);
  const props = [
    interaction !== "repel" ? `interaction="${interaction}"` : "",
    strength !== 2400 ? `strength={${strength}}` : "",
    radius !== 90 ? `radius={${radius}}` : "",
    speed !== 1 ? `speed={${speed}}` : "",
    platform === "next" && textShape && text ? `text=${JSON.stringify(text)}` : "",
  ].filter(Boolean).join(" ");
  const tag = `<${C}${platform === "native" ? " width={320}" : ""}${props ? " " + props : ""} />`;
  const guide =
    platform === "next"
      ? `// 1. Download ${C}.tsx and put it in components/\n// 2. Use it in any page or component (it's a Client Component):\n\nimport ${C} from "@/components/${C}";\n\nexport default function Page() {\n  return (\n    <div style={{ maxWidth: 480 }}>\n      ${tag}\n    </div>\n  );\n}`
      : `// 1. Install Skia once:  npx expo install @shopify/react-native-skia\n// 2. Download ${C}.tsx and put it next to your screen\n// 3. Use it:\n\nimport ${C} from "./${C}";\n\nexport default function Screen() {\n  return ${tag};\n}`;

  return (
    <>
      <Header
        title="Live component"
        desc={
          <>
            A small file that runs the simulation itself instead of a recording — about {prettyBytes(bytes(code))}, however many particles. Particles react to the
            pointer or touch, tapping replays it, and it pauses off-screen and for reduced motion.
          </>
        }
      />
      <div className="flex flex-wrap gap-4">
        <Segmented label="For" value={platform} options={[{ value: "next", label: "Next.js / React" }, { value: "native", label: "React Native" }]} onChange={setPlatform} />
        {layers.length > 1 ? <Segmented label="Layer" value={layer.id} options={layers.map((l) => ({ value: l.id, label: l.name }))} onChange={setId} /> : null}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <PreviewBox scene={scene} label="Live — move the pointer over it, click to replay">
          <LiveCanvas config={config} opts={opts} />
        </PreviewBox>
        <div className="grid content-start gap-3">
          <div className="flex flex-wrap gap-2">
            <CopyBtn text={code} />
            <DownloadBtn label={`${C}.tsx`} onClick={() => download(code, `${C}.tsx`)} />
          </div>
          <Segmented
            label="Pointer / touch"
            value={interaction}
            options={[{ value: "repel", label: "Push away" }, { value: "attract", label: "Pull in" }, { value: "none", label: "Off" }]}
            onChange={setInteraction}
          />
          {interaction !== "none" ? (
            <>
              <Slider label="Strength" value={strength} min={200} max={8000} step={100} onChange={setStrength} />
              <Slider label="Reach" value={radius} min={20} max={300} onChange={setRadius} unit="px" />
            </>
          ) : null}
          <Slider label="Speed" value={speed} min={0.25} max={3} step={0.25} onChange={setSpeed} unit="×" />
          {textShape && platform === "next" ? <TextField label="Try other text (the text prop)" value={text} onChange={setText} maxLength={40} /> : null}
          <p className="text-xs text-muted">These settings only change the usage line below — every one of them is a prop you can set in your code.</p>
        </div>
      </div>
      <Code code={guide} title="How to use" />
      <Code
        code={
          platform === "next"
            ? `Props (all optional)\n${textShape ? "text                string    new words (\\n for a new line)\n" : ""}colors              string[]  particle colours\nspeed               number    1 = as designed\ninteraction         "repel" | "attract" | "none"   default "repel"\nstrength            number    px/s², default 2400\nradius              number    px, default 90\npaused              boolean\nreplayOnTap         boolean   default true\nignoreReducedMotion boolean   default false\nlabel, className, style`
            : `Props (all optional)\nwidth               number    points, default ${scene.width} (height follows)\ncolors              string[]  particle colours\nspeed               number    1 = as designed\ninteraction         "repel" | "attract" | "none"   default "repel"\nstrength            number    default 2400\nradius              number    default 90\npaused              boolean\nreplayOnTap         boolean   default true\nignoreReducedMotion boolean   default false\nlabel               string`
        }
        title="Props"
      />
      <Code code={code} title={`${C}.tsx`} />
    </>
  );
}
