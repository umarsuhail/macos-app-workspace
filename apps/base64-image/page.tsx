"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type ReactNode } from "react";
import { ArrowLeftRight, Check, CircleAlert, Copy, Download, FileText, ImagePlus, LoaderCircle, Plus, X } from "lucide-react";
import { DISPLAY_LIMIT, FORMATS, SUPPORTED_LABELS, combineOutputs, dataUrl, decodeInput, downloadBlob, encodeFile, findDataUrls, formatOutput, formatSize, readBlobBase64, stem, svgDataUrl, type Encoded, type Format, type OutputSource } from "./convert";
import { DEFAULT_SHRINK, SHRINK_FORMATS, shrink, type ShrinkFormat, type ShrinkSettings } from "./shrink";
import "./base64.css";

type Mode = "encode" | "decode";
type Size = { src: string; width: number; height: number } | { src: string; failed: true };
type Shrunk = { key: string; base64: string; mime: string; size: number; width: number; height: number } | { key: string; error: string };
type Item = { id: string; original: Encoded; width?: number; height?: number; svgText?: string; shrunk?: Shrunk };

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const isTextFile = (file: File) => file.type.startsWith("text/") && file.type !== "text/xml" || /\.(txt|b64|base64|css|html?|md|json)$/i.test(file.name);
const isSvg = (item: Item) => item.original.type.mime === "image/svg+xml";
const MAX_SIDES = [0, 2048, 1600, 1024, 512, 256, 128, 64];
const SETTINGS = "base64-image-settings";

function naturalSize(src: string) {
  return new Promise<{ width?: number; height?: number }>(resolve => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth ? { width: image.naturalWidth, height: image.naturalHeight } : {});
    image.onerror = () => resolve({});
    image.src = src;
  });
}

// The bytes an item's output is made from: shrunk when shrinking is on and it worked,
// the original otherwise. An SVG can be written as text instead of Base64.
function sourceFor(item: Item, settings: ShrinkSettings, svgAsText: boolean): OutputSource {
  const { name, type, base64 } = item.original;
  if (isSvg(item)) return { name, mime: type.mime, base64, width: item.width, height: item.height, compactUrl: svgAsText && item.svgText ? svgDataUrl(item.svgText) : undefined };
  const shrunk = item.shrunk;
  if (settings.enabled && shrunk && "base64" in shrunk && shrunk.key === shrinkKey(settings)) return { name, mime: shrunk.mime, base64: shrunk.base64, width: shrunk.width, height: shrunk.height };
  return { name, mime: type.mime, base64, width: item.width, height: item.height };
}
const shrinkKey = (settings: ShrinkSettings) => JSON.stringify([settings.maxSide, settings.format, settings.quality]);
const outputBytes = (source: OutputSource) => (source.compactUrl ? source.compactUrl.length : Math.floor(source.base64.length * 3 / 4) - (source.base64.match(/=+$/)?.[0].length ?? 0));

export default function Base64Image() {
  const [mode, setMode] = useState<Mode>("encode");
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [reading, setReading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [dragging, setDragging] = useState(false);
  const [settings, setSettings] = useState<ShrinkSettings>(DEFAULT_SHRINK);
  const [svgAsText, setSvgAsText] = useState(true);
  const [format, setFormat] = useState<Format>("dataurl");
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    const restore = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS) ?? "null") as { shrink?: Partial<ShrinkSettings>; svgAsText?: boolean; format?: Format } | null;
        if (!saved) return;
        setSettings(current => ({ ...current, ...saved.shrink, enabled: false }));
        if (typeof saved.svgAsText === "boolean") setSvgAsText(saved.svgAsText);
        if (saved.format && FORMATS.some(item => item.id === saved.format)) setFormat(saved.format);
      } catch { /* Defaults stay. */ }
    };
    restore();
  }, []);
  useEffect(() => {
    try { localStorage.setItem(SETTINGS, JSON.stringify({ shrink: settings, svgAsText, format })); } catch { /* Storage blocked. */ }
  }, [settings, svgAsText, format]);

  // Shrinks each picture again whenever the settings change. An answer for settings
  // that have changed since is thrown away.
  useEffect(() => {
    if (!settings.enabled) return;
    const key = shrinkKey(settings);
    for (const item of items) {
      const job = `${item.id}:${key}`;
      if (isSvg(item) || item.shrunk?.key === key || inFlight.current.has(job)) continue;
      inFlight.current.add(job);
      void (async () => {
        let shrunk: Shrunk;
        try {
          const blob = new Blob([Uint8Array.from(atob(item.original.base64), character => character.charCodeAt(0))], { type: item.original.type.mime });
          const result = await shrink(blob, item.original.type.mime, settings);
          shrunk = { key, base64: await readBlobBase64(result.blob), mime: result.mime, size: result.blob.size, width: result.width, height: result.height };
        } catch { shrunk = { key, error: "This browser can't redraw this image, so its original bytes are used." }; }
        inFlight.current.delete(job);
        setItems(list => list.map(entry => (entry.id === item.id ? { ...entry, shrunk } : entry)));
      })();
    }
  }, [settings, items]);

  async function encode(files: File[]) {
    setMode("encode");
    setErrors([]);
    setReading(count => count + files.length);
    const added: Item[] = [], problems: string[] = [];
    for (const file of files) {
      try {
        const original = await encodeFile(file);
        const size = await naturalSize(dataUrl(original.type.mime, original.base64));
        added.push({ id: crypto.randomUUID(), original, ...size, ...(original.type.mime === "image/svg+xml" ? { svgText: await file.text() } : {}) });
      } catch (error) { problems.push(message(error)); }
      finally { setReading(count => count - 1); }
    }
    if (added.length) { setItems(list => [...list, ...added]); setSelected(added[0].id); }
    setErrors(problems);
  }

  async function openFiles(files: File[]) {
    const text = files.find(isTextFile);
    if (text && files.length === 1) { setMode("decode"); setInput(await text.text()); }
    else void encode(files.filter(file => !isTextFile(file)));
  }

  function onPaste(event: ClipboardEvent) {
    const files = [...event.clipboardData.files].filter(item => !isTextFile(item));
    if (!files.length) return;
    event.preventDefault();
    void encode(files);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const files = [...event.dataTransfer.files];
    if (files.length) void openFiles(files);
  }

  function remove(id: string) {
    setItems(list => {
      const next = list.filter(item => item.id !== id);
      if (selected === id) setSelected(next[0]?.id ?? null);
      return next;
    });
  }

  return (
    <div className="b64" onPaste={onPaste} onDrop={onDrop}
      onDragOver={event => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDragging(true); } }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}>
      <header className="b64-bar">
        <div className="b64-modes" role="tablist" aria-label="Direction">
          <button role="tab" aria-selected={mode === "encode"} onClick={() => setMode("encode")}>Image <ArrowLeftRight size={12} className="b64-arrow" /> Base64</button>
          <button role="tab" aria-selected={mode === "decode"} onClick={() => setMode("decode")}>Base64 <ArrowLeftRight size={12} className="b64-arrow" /> Image</button>
        </div>
        <span className="b64-note">Runs in your browser. Files are never uploaded, and keep their exact bytes unless you turn on Shrink.</span>
      </header>
      {mode === "encode"
        ? <EncodeView items={items} selected={items.find(item => item.id === selected) ?? items[0] ?? null} reading={reading} errors={errors}
            settings={settings} onSettings={setSettings} svgAsText={svgAsText} onSvgAsText={setSvgAsText} format={format} onFormat={setFormat}
            onFiles={files => void encode(files)} onSelect={setSelected} onRemove={remove} onClear={() => { setItems([]); setErrors([]); setSelected(null); }}
            onDecodeBack={text => { setInput(text); setMode("decode"); }} />
        : <DecodeView input={input} onInput={setInput} onTextFile={file => void openFiles([file])} />}
      {dragging && <div className="b64-drop" aria-hidden="true"><ImagePlus size={28} /><strong>Drop images to encode them</strong><span>or a .txt file with Base64 to decode it</span></div>}
    </div>
  );
}

type EncodeProps = {
  items: Item[]; selected: Item | null; reading: number; errors: string[];
  settings: ShrinkSettings; onSettings: (settings: ShrinkSettings) => void; svgAsText: boolean; onSvgAsText: (value: boolean) => void; format: Format; onFormat: (format: Format) => void;
  onFiles: (files: File[]) => void; onSelect: (id: string) => void; onRemove: (id: string) => void; onClear: () => void; onDecodeBack: (text: string) => void;
};

function EncodeView({ items, selected, reading, errors, settings, onSettings, svgAsText, onSvgAsText, format, onFormat, onFiles, onSelect, onRemove, onClear, onDecodeBack }: EncodeProps) {
  const picker = useRef<HTMLInputElement>(null);
  const [scope, setScope] = useState<"one" | "all">("one");
  const all = scope === "all" && items.length > 1;
  const sources = useMemo(() => items.map(item => sourceFor(item, settings, svgAsText)), [items, settings, svgAsText]);
  const current = selected ? sources[items.indexOf(selected)] : null;
  const output = useMemo(() => (all ? combineOutputs(format, sources) : current ? formatOutput(format, current) : ""), [all, current, format, sources]);
  const pick = (event: ChangeEvent<HTMLInputElement>) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; if (files.length) onFiles(files); };
  const choose = () => picker.current?.click();
  const originalBytes = all ? items.reduce((sum, item) => sum + item.original.size, 0) : selected?.original.size ?? 0;
  const usedBytes = all ? sources.reduce((sum, source) => sum + outputBytes(source), 0) : current ? outputBytes(current) : 0;
  const shrinking = settings.enabled && selected && !isSvg(selected) && selected.shrunk?.key !== shrinkKey(settings);
  const fileName = all ? "images" : stem(selected?.original.name ?? "image");

  return (
    <div className="b64-body">
      <input ref={picker} type="file" multiple accept="image/*,.avif,.ico,.svg,.tif,.tiff" hidden onChange={pick} />
      <section className="b64-panel" aria-label="Images">
        <div className="b64-panel-head">
          <h2>{items.length > 1 ? `${items.length} images` : "Image"}</h2>
          {items.length > 0 && <><button className="b64-button" onClick={choose}><Plus size={13} /> Add</button><button className="b64-icon" aria-label="Clear all" title="Clear all" onClick={onClear}><X size={14} /></button></>}
        </div>
        {items.length > 1 && (
          <ul className="b64-strip" aria-label="Images">
            {items.map((item, index) => (
              <li key={item.id} className={item === selected ? "active" : ""}>
                <button onClick={() => onSelect(item.id)} title={item.original.name} aria-pressed={item === selected}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a thumbnail of the picked file's own bytes */}
                  <img src={dataUrl(item.original.type.mime, item.original.base64)} alt={item.original.name} />
                  <small>{formatSize(outputBytes(sources[index]))}</small>
                </button>
                <button className="b64-strip-remove" aria-label={`Remove ${item.original.name}`} title="Remove" onClick={() => onRemove(item.id)}><X size={11} /></button>
              </li>
            ))}
          </ul>
        )}
        {reading > 0 && !items.length
          ? <div className="b64-empty"><LoaderCircle size={22} className="b64-spin" /><p>Reading {reading === 1 ? "the image" : `${reading} images`}…</p></div>
          : selected && current
            ? <Preview src={current.compactUrl ?? dataUrl(current.mime, current.base64)} name={selected.original.name}
                facts={[selected.original.type.label + (current.mime !== selected.original.type.mime ? ` → ${current.mime.replace("image/", "").toUpperCase()}` : ""),
                  current.base64 === selected.original.base64 && !current.compactUrl ? formatSize(selected.original.size) : `${formatSize(selected.original.size)} → ${formatSize(outputBytes(current))}`]}
                dimensions={current.width && current.height ? `${current.width} × ${current.height}` : undefined} />
            : <button className="b64-empty b64-pick" onClick={choose}>
                <ImagePlus size={26} />
                <strong>Choose images</strong>
                <p>or drop them here, or paste with Ctrl+V / ⌘V</p>
                <small>{SUPPORTED_LABELS}</small>
              </button>}
        {items.length > 0 && <ShrinkOptions settings={settings} onChange={onSettings} hasSvg={items.some(isSvg)} hasRaster={items.some(item => !isSvg(item))} svgAsText={svgAsText} onSvgAsText={onSvgAsText}
          problem={selected?.shrunk && "error" in selected.shrunk && settings.enabled ? selected.shrunk.error : undefined} busy={!!shrinking} />}
        {errors.map(error => <p key={error} className="b64-error" role="alert"><CircleAlert size={14} /> {error}</p>)}
      </section>
      <section className="b64-panel" aria-label="Base64 output">
        <div className="b64-panel-head">
          <h2>Output</h2>
          {items.length > 1 && (
            <div className="b64-formats" role="radiogroup" aria-label="Which images">
              <button role="radio" aria-checked={!all} onClick={() => setScope("one")}>This image</button>
              <button role="radio" aria-checked={all} onClick={() => setScope("all")}>All {items.length}</button>
            </div>
          )}
        </div>
        <div className="b64-chips" role="radiogroup" aria-label="Output format">
          {FORMATS.map(item => <button key={item.id} role="radio" aria-checked={format === item.id} title={item.title} onClick={() => onFormat(item.id)}>{item.label}</button>)}
        </div>
        <TextBox value={output} placeholder="The Base64 for your images appears here." />
        {output && <div className="b64-foot">
          <span className="b64-stats">{output.length.toLocaleString()} characters · {formatSize(output.length)}
            <em>{usedBytes < originalBytes ? `the image data is ${Math.round((1 - usedBytes / originalBytes) * 100)}% smaller than the original file${all ? "s" : ""}` : `${Math.round((output.length / Math.max(1, originalBytes) - 1) * 100)}% larger than the file${all ? "s" : ""}`}</em>
          </span>
          <span className="b64-actions">
            {!all && current && <button className="b64-button" onClick={() => onDecodeBack(dataUrl(current.mime, current.base64))} title="Open this in Base64 → Image">Decode it back</button>}
            <button className="b64-button" onClick={() => downloadBlob(new Blob([output], { type: "text/plain" }), `${fileName}.txt`)}><Download size={13} /> .txt</button>
            <CopyButton text={output} />
          </span>
        </div>}
      </section>
    </div>
  );
}

function ShrinkOptions({ settings, onChange, hasSvg, hasRaster, svgAsText, onSvgAsText, problem, busy }: { settings: ShrinkSettings; onChange: (settings: ShrinkSettings) => void; hasSvg: boolean; hasRaster: boolean; svgAsText: boolean; onSvgAsText: (value: boolean) => void; problem?: string; busy: boolean }) {
  const set = (change: Partial<ShrinkSettings>) => onChange({ ...settings, ...change });
  return (
    <div className="b64-options">
      {hasRaster && <>
        <label className="b64-check"><input type="checkbox" checked={settings.enabled} onChange={event => set({ enabled: event.target.checked })} /> Shrink before encoding {busy && <LoaderCircle size={12} className="b64-spin" />}</label>
        {settings.enabled && (
          <div className="b64-option-row">
            <label>Longest side
              <select value={settings.maxSide} onChange={event => set({ maxSide: Number(event.target.value) })}>
                {MAX_SIDES.map(side => <option key={side} value={side}>{side ? `${side} px` : "Keep size"}</option>)}
              </select>
            </label>
            <label>Format
              <select value={settings.format} onChange={event => set({ format: event.target.value as ShrinkFormat })}>
                {SHRINK_FORMATS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            {settings.format !== "image/png" && <label>Quality
              <input type="range" min={.4} max={1} step={.02} value={settings.quality} onChange={event => set({ quality: Number(event.target.value) })} />
              <output>{Math.round(settings.quality * 100)}</output>
            </label>}
          </div>
        )}
        {problem && <p className="b64-muted b64-option-note">{problem}</p>}
        {settings.enabled && <p className="b64-muted b64-option-note">Animated GIFs keep only their first frame. Formats your browser can&rsquo;t write become PNG.</p>}
      </>}
      {hasSvg && <label className="b64-check"><input type="checkbox" checked={svgAsText} onChange={event => onSvgAsText(event.target.checked)} /> Write SVGs as URL-encoded text instead of Base64 (usually about a third smaller)</label>}
    </div>
  );
}

function DecodeView({ input, onInput, onTextFile }: { input: string; onInput: (text: string) => void; onTextFile: (file: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  // Decoding a long paste waits for typing to settle instead of blocking it.
  const deferred = useDeferredValue(input);
  const many = useMemo(() => {
    const found = /data:/i.test(deferred) ? findDataUrls(deferred) : null;
    return found && found.images.length > 1 ? found : null;
  }, [deferred]);
  const result = useMemo(() => (many ? null : decodeInput(deferred)), [deferred, many]);
  const decoded = result?.ok ? result : null;
  const src = decoded ? dataUrl(decoded.type.mime, decoded.base64) : "";
  const save = (bytes: Uint8Array, mime: string, name: string) => downloadBlob(new Blob([bytes as BlobPart], { type: mime }), name);

  return (
    <div className="b64-body">
      <input ref={picker} type="file" accept=".txt,.b64,.base64,.css,.html,.htm,.md,.json,text/*" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onTextFile(file); }} />
      <section className="b64-panel" aria-label="Base64 input">
        <div className="b64-panel-head">
          <h2>Base64</h2>
          <button className="b64-button" onClick={() => picker.current?.click()}><FileText size={13} /> Open a file</button>
          {input && <button className="b64-icon" aria-label="Clear" title="Clear" onClick={() => onInput("")}><X size={14} /></button>}
        </div>
        <textarea className="b64-text" value={input} onChange={event => onInput(event.target.value)} spellCheck={false} autoFocus
          placeholder={"Paste Base64 or a data URL, for example\ndata:image/png;base64,iVBORw0KGgo…\n\nAn <img> tag or CSS url(…) works too, and so does a whole\nstylesheet or page: every image in it is found."} aria-label="Base64 to decode" />
        {result && !result.ok && <p className="b64-error" role="alert"><CircleAlert size={14} /> {result.error}</p>}
      </section>
      <section className="b64-panel" aria-label="Images">
        <div className="b64-panel-head"><h2>{many ? `${many.images.length} images found` : "Image"}</h2></div>
        {many ? (
          <>
            <ul className="b64-gallery">
              {many.images.map((image, index) => (
                <li key={image.base64.slice(0, 64) + index}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the decoded bytes as they are */}
                  <img src={dataUrl(image.type.mime, image.base64)} alt={`Image ${index + 1}`} />
                  <span>{image.type.label} · {formatSize(image.bytes.length)}</span>
                  <button className="b64-icon" aria-label={`Download image ${index + 1}`} title="Download" onClick={() => save(image.bytes, image.type.mime, `image-${index + 1}.${image.type.ext}`)}><Download size={13} /></button>
                </li>
              ))}
            </ul>
            <div className="b64-foot">
              <span className="b64-stats">{many.skipped ? `${many.skipped} data URL${many.skipped === 1 ? " isn't an image" : "s aren't images"} and ${many.skipped === 1 ? "was" : "were"} skipped.` : "Exact bytes from the Base64."}</span>
              <span className="b64-actions"><button className="b64-button primary" onClick={() => many.images.forEach((image, index) => setTimeout(() => save(image.bytes, image.type.mime, `image-${index + 1}.${image.type.ext}`), index * 250))}><Download size={13} /> Download all</button></span>
            </div>
          </>
        ) : decoded
          ? <Preview src={src} facts={[decoded.type.label, formatSize(decoded.bytes.length)]} />
          : <div className="b64-empty"><ImagePlus size={26} /><p>The decoded image appears here.</p></div>}
        {decoded && <div className="b64-foot">
          <span className="b64-stats">Exact bytes from the Base64, ready to save as .{decoded.type.ext}</span>
          <span className="b64-actions">
            <button className="b64-button primary" onClick={() => save(decoded.bytes, decoded.type.mime, `decoded-image.${decoded.type.ext}`)}><Download size={13} /> Download image</button>
          </span>
        </div>}
      </section>
    </div>
  );
}

// Shows the image's bytes as they are; the checkerboard reveals transparency.
function Preview({ src, name, facts, dimensions }: { src: string; name?: string; facts: ReactNode[]; dimensions?: string }) {
  const [size, setSize] = useState<Size | null>(null);
  const current = size?.src === src ? size : null;
  const shown = dimensions ?? (current && !("failed" in current) ? `${current.width} × ${current.height}` : undefined);
  return (
    <div className="b64-preview">
      <div className="b64-stage">
        {current && "failed" in current
          ? <p className="b64-muted">This browser can&rsquo;t display this format, but the file is intact and can still be saved.</p>
          // eslint-disable-next-line @next/next/no-img-element -- shows the original bytes; next/image would re-encode them
          : <img src={src} alt={name ?? "Decoded image"} draggable={false}
              onLoad={event => setSize({ src, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
              onError={() => setSize({ src, failed: true })} />}
      </div>
      <dl className="b64-facts">
        {name && <div className="b64-name"><dt>Name</dt><dd title={name}>{name}</dd></div>}
        <div><dt>Type</dt><dd>{facts[0]}</dd></div>
        <div><dt>Size</dt><dd>{facts[1]}</dd></div>
        {shown && <div><dt>Dimensions</dt><dd>{shown}</dd></div>}
      </dl>
    </div>
  );
}

// Very long text is cut short on screen only, so the box stays responsive.
function TextBox({ value, placeholder }: { value: string; placeholder: string }) {
  const shortened = value.length > DISPLAY_LIMIT;
  return (
    <>
      <textarea className="b64-text" readOnly value={shortened ? value.slice(0, DISPLAY_LIMIT) + "…" : value} placeholder={placeholder} spellCheck={false}
        aria-label="Base64 output" onFocus={event => { if (!shortened) event.currentTarget.select(); }} />
      {shortened && <p className="b64-muted b64-cut">Showing the first {DISPLAY_LIMIT.toLocaleString()} characters. Copy and .txt include all of it.</p>}
    </>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("copied"); }
    catch { setState("failed"); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1800);
  }
  return (
    <button className="b64-button primary" onClick={() => void copy()} title={state === "failed" ? "Copying was blocked. Use .txt instead." : undefined}>
      {state === "copied" ? <><Check size={13} /> Copied</> : state === "failed" ? <><CircleAlert size={13} /> Copy blocked</> : <><Copy size={13} /> Copy</>}
    </button>
  );
}
