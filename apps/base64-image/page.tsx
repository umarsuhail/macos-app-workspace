"use client";

import { useDeferredValue, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type ReactNode } from "react";
import { ArrowLeftRight, Check, CircleAlert, Copy, Download, FileText, ImagePlus, LoaderCircle, X } from "lucide-react";
import { DISPLAY_LIMIT, FORMATS, SUPPORTED_LABELS, dataUrl, decodeInput, downloadBlob, encodeFile, formatOutput, formatSize, stem, type Encoded, type Format } from "./convert";
import "./base64.css";

type Mode = "encode" | "decode";
type Size = { src: string; width: number; height: number } | { src: string; failed: true };

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const isTextFile = (file: File) => file.type.startsWith("text/") || /\.(txt|b64|base64|css|html?|md|json)$/i.test(file.name);

export default function Base64Image() {
  const [mode, setMode] = useState<Mode>("encode");
  const [encoded, setEncoded] = useState<Encoded | null>(null);
  const [encoding, setEncoding] = useState<string | null>(null);
  const [encodeError, setEncodeError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [dragging, setDragging] = useState(false);

  async function encode(file: File) {
    setMode("encode");
    setEncoding(file.name);
    setEncodeError(null);
    try { setEncoded(await encodeFile(file)); }
    catch (error) { setEncodeError(message(error)); }
    finally { setEncoding(null); }
  }

  async function openFile(file: File) {
    if (isTextFile(file)) { setMode("decode"); setInput(await file.text()); }
    else void encode(file);
  }

  function onPaste(event: ClipboardEvent) {
    const file = [...event.clipboardData.files].find(item => !isTextFile(item));
    if (!file) return;
    event.preventDefault();
    void encode(file);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void openFile(file);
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
        <span className="b64-note">Runs in your browser. Files are never uploaded or re-encoded.</span>
      </header>
      {mode === "encode"
        ? <EncodeView encoded={encoded} encoding={encoding} error={encodeError} onFile={file => void encode(file)} onClear={() => { setEncoded(null); setEncodeError(null); }}
            onDecodeBack={text => { setInput(text); setMode("decode"); }} />
        : <DecodeView input={input} onInput={setInput} onTextFile={file => void openFile(file)} />}
      {dragging && <div className="b64-drop" aria-hidden="true"><ImagePlus size={28} /><strong>Drop an image to encode it</strong><span>or a .txt file with Base64 to decode it</span></div>}
    </div>
  );
}

function EncodeView({ encoded, encoding, error, onFile, onClear, onDecodeBack }: {
  encoded: Encoded | null; encoding: string | null; error: string | null;
  onFile: (file: File) => void; onClear: () => void; onDecodeBack: (text: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [format, setFormat] = useState<Format>("dataurl");
  const output = useMemo(() => encoded ? formatOutput(format, encoded.type.mime, encoded.base64) : "", [encoded, format]);
  const src = encoded ? dataUrl(encoded.type.mime, encoded.base64) : "";
  const pick = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onFile(file); };
  const choose = () => picker.current?.click();

  return (
    <div className="b64-body">
      <input ref={picker} type="file" accept="image/*,.avif,.ico,.svg,.tif,.tiff" hidden onChange={pick} />
      <section className="b64-panel" aria-label="Image">
        <div className="b64-panel-head">
          <h2>Image</h2>
          {encoded && <><button className="b64-button" onClick={choose}><ImagePlus size={13} /> Replace</button><button className="b64-icon" aria-label="Clear" title="Clear" onClick={onClear}><X size={14} /></button></>}
        </div>
        {encoding
          ? <div className="b64-empty"><LoaderCircle size={22} className="b64-spin" /><p>Reading {encoding}…</p></div>
          : encoded
            ? <Preview src={src} name={encoded.name} facts={[encoded.type.label, formatSize(encoded.size)]} />
            : <button className="b64-empty b64-pick" onClick={choose}>
                <ImagePlus size={26} />
                <strong>Choose an image</strong>
                <p>or drop one here, or paste it with Ctrl+V / ⌘V</p>
                <small>{SUPPORTED_LABELS}</small>
              </button>}
        {error && <p className="b64-error" role="alert"><CircleAlert size={14} /> {error}</p>}
      </section>
      <section className="b64-panel" aria-label="Base64 output">
        <div className="b64-panel-head">
          <h2>Base64</h2>
          <div className="b64-formats" role="radiogroup" aria-label="Output format">
            {FORMATS.map(item => <button key={item.id} role="radio" aria-checked={format === item.id} onClick={() => setFormat(item.id)}>{item.label}</button>)}
          </div>
        </div>
        <TextBox value={output} placeholder="The Base64 for your image appears here." />
        {encoded && <div className="b64-foot">
          <span className="b64-stats">{output.length.toLocaleString()} characters · {formatSize(output.length)} <em>{Math.round((output.length / encoded.size - 1) * 100)}% larger than the file</em></span>
          <span className="b64-actions">
            <button className="b64-button" onClick={() => onDecodeBack(dataUrl(encoded.type.mime, encoded.base64))} title="Open this in Base64 → Image">Decode it back</button>
            <button className="b64-button" onClick={() => downloadBlob(new Blob([output], { type: "text/plain" }), `${stem(encoded.name)}.txt`)}><Download size={13} /> .txt</button>
            <CopyButton text={output} />
          </span>
        </div>}
      </section>
    </div>
  );
}

function DecodeView({ input, onInput, onTextFile }: { input: string; onInput: (text: string) => void; onTextFile: (file: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  // Decoding a long paste waits for typing to settle instead of blocking it.
  const deferred = useDeferredValue(input);
  const result = useMemo(() => decodeInput(deferred), [deferred]);
  const decoded = result?.ok ? result : null;
  const src = decoded ? dataUrl(decoded.type.mime, decoded.base64) : "";

  return (
    <div className="b64-body">
      <input ref={picker} type="file" accept=".txt,.b64,.base64,text/*" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onTextFile(file); }} />
      <section className="b64-panel" aria-label="Base64 input">
        <div className="b64-panel-head">
          <h2>Base64</h2>
          <button className="b64-button" onClick={() => picker.current?.click()}><FileText size={13} /> Open .txt</button>
          {input && <button className="b64-icon" aria-label="Clear" title="Clear" onClick={() => onInput("")}><X size={14} /></button>}
        </div>
        <textarea className="b64-text" value={input} onChange={event => onInput(event.target.value)} spellCheck={false} autoFocus
          placeholder={"Paste Base64 or a data URL, for example\ndata:image/png;base64,iVBORw0KGgo…\n\nAn <img> tag or CSS url(…) containing one works too."} aria-label="Base64 to decode" />
        {result && !result.ok && <p className="b64-error" role="alert"><CircleAlert size={14} /> {result.error}</p>}
      </section>
      <section className="b64-panel" aria-label="Image">
        <div className="b64-panel-head"><h2>Image</h2></div>
        {decoded
          ? <Preview src={src} facts={[decoded.type.label, formatSize(decoded.bytes.length)]} />
          : <div className="b64-empty"><ImagePlus size={26} /><p>The decoded image appears here.</p></div>}
        {decoded && <div className="b64-foot">
          <span className="b64-stats">Exact bytes from the Base64, ready to save as .{decoded.type.ext}</span>
          <span className="b64-actions">
            <button className="b64-button primary" onClick={() => downloadBlob(new Blob([decoded.bytes as BlobPart], { type: decoded.type.mime }), `decoded-image.${decoded.type.ext}`)}><Download size={13} /> Download image</button>
          </span>
        </div>}
      </section>
    </div>
  );
}

// Shows the original bytes as they are; the checkerboard reveals transparency.
function Preview({ src, name, facts }: { src: string; name?: string; facts: ReactNode[] }) {
  const [size, setSize] = useState<Size | null>(null);
  const current = size?.src === src ? size : null;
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
        {current && !("failed" in current) && <div><dt>Dimensions</dt><dd>{current.width} × {current.height}</dd></div>}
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
