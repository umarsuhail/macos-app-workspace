"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, Heart, Pause, Play, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { downloadUrl, fileUrl, formatSize, type ImageItem } from "./api";
import { MAX_ZOOM, addTags, describeSize, parseTagInput, zoomAt, type View } from "./gallery";

// Popups close through their buttons or Esc only, so a stray click can't dismiss them.
export function Modal({ title, className, close, children }: { title: string; className?: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className={`media-dialog${className ? ` ${className}` : ""}`} aria-label={title} onCancel={event => { event.preventDefault(); close(); }}>{children}</dialog>;
}

export function ConfirmDialog({ title, message, action, busy, onConfirm, close }: { title: string; message: string; action: string; busy: boolean; onConfirm: () => void; close: () => void }) {
  return (
    <Modal title={title} close={() => { if (!busy) close(); }}>
      <div className="media-confirm">
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="media-confirm-actions">
          <button type="button" className="media-button" disabled={busy} onClick={close}>Cancel</button>
          <button type="button" className="media-button danger" disabled={busy} onClick={onConfirm}>{busy ? "Deleting…" : action}</button>
        </div>
      </div>
    </Modal>
  );
}

type ViewerProps = {
  images: ImageItem[];
  index: number;
  onIndex: (index: number) => void;
  onRename: (image: ImageItem, name: string) => void;
  onDelete: (image: ImageItem) => void;
  onFavorite: (image: ImageItem) => void;
  onTags: (image: ImageItem, tags: string[]) => void;
  close: () => void;
};

const SLIDE_SECONDS = 4;
const FIT: View = { zoom: 1, x: 0, y: 0 };

export function Viewer({ images, index, onIndex, onRename, onDelete, onFavorite, onTags, close }: ViewerProps) {
  const image = images[index];
  const [size, setSize] = useState<{ id: string; width: number; height: number } | null>(null);
  const [view, setView] = useState<View & { id: string }>({ ...FIT, id: image.id });
  const [playing, setPlaying] = useState(false);
  const [tagText, setTagText] = useState("");
  const inner = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  // A new image always opens fitted to the window.
  const current = view.id === image.id ? view : { ...FIT, id: image.id };
  const previous = () => { if (index > 0) onIndex(index - 1); };
  const next = () => { if (index < images.length - 1) onIndex(index + 1); };

  const pointFor = (clientX: number, clientY: number) => {
    const box = stage.current?.getBoundingClientRect();
    return box ? { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 } : { x: 0, y: 0 };
  };
  const zoomBy = (factor: number, point = { x: 0, y: 0 }) => setView({ ...zoomAt(current, factor, point.x, point.y), id: image.id });

  // Otherwise the popup focuses the name field on opening, which would capture the arrow keys.
  useEffect(() => { inner.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).tagName === "INPUT" || document.querySelectorAll("dialog[open]").length > 1) return;
      if (event.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      if (event.key === "ArrowRight" && index < images.length - 1) onIndex(index + 1);
      if (event.key === "+" || event.key === "=") setView(v => ({ ...zoomAt(v.id === image.id ? v : FIT, 1.5, 0, 0), id: image.id }));
      if (event.key === "-") setView(v => ({ ...zoomAt(v.id === image.id ? v : FIT, 1 / 1.5, 0, 0), id: image.id }));
      if (event.key === "0") setView({ ...FIT, id: image.id });
      if (event.key === "f" || event.key === "F") onFavorite(image);
      if (event.key === " ") { event.preventDefault(); setPlaying(p => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onIndex, onFavorite, image]);

  // Slideshow: moves on every few seconds and stops at the last image.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index < images.length - 1) onIndex(index + 1);
      else setPlaying(false);
    }, SLIDE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [playing, index, images.length, onIndex]);

  function commitName(input: HTMLInputElement) {
    const name = input.value.trim();
    if (name && name !== image.name) onRename(image, name);
    else input.value = image.name;
  }
  function addTag() {
    const added = parseTagInput(tagText);
    if (added.length) onTags(image, addTags(image.tags, added));
    setTagText("");
  }

  const known = size?.id === image.id ? size : image.width && image.height ? { width: image.width, height: image.height } : null;
  const zoomed = current.zoom > 1;

  return (
    <Modal title={image.name} className="media-viewer" close={close}>
      <div className="media-viewer-inner" ref={inner} tabIndex={-1}>
        <header>
          <input key={image.id} aria-label="Image name" defaultValue={image.name} spellCheck={false} onBlur={event => commitName(event.target)} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
          <button type="button" className={`media-icon${image.favorite ? " media-fav-on" : ""}`} aria-pressed={image.favorite} aria-label={image.favorite ? "Remove from favorites" : "Add to favorites"} title="Favorite (F)" onClick={() => onFavorite(image)}><Heart size={15} fill={image.favorite ? "currentColor" : "none"} /></button>
          <button type="button" className="media-icon" aria-label="Zoom out" title="Zoom out (−)" disabled={!zoomed} onClick={() => zoomBy(1 / 1.5)}><ZoomOut size={15} /></button>
          <button type="button" className="media-zoom-level" title="Fit to window (0)" onClick={() => setView({ ...FIT, id: image.id })}>{Math.round(current.zoom * 100)}%</button>
          <button type="button" className="media-icon" aria-label="Zoom in" title="Zoom in (+)" disabled={current.zoom >= MAX_ZOOM} onClick={() => zoomBy(1.5)}><ZoomIn size={15} /></button>
          <button type="button" className="media-icon" aria-label={playing ? "Pause slideshow" : "Play slideshow"} title={`Slideshow (Space), ${SLIDE_SECONDS} seconds each`} disabled={images.length < 2} onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
          <a className="media-icon" href={downloadUrl(image.id)} aria-label="Download" title="Download"><Download size={15} /></a>
          <button type="button" className="media-icon" aria-label="Delete image" title="Delete" onClick={() => onDelete(image)}><Trash2 size={15} /></button>
          <button type="button" className="media-icon" aria-label="Close viewer" title="Close (Esc)" onClick={close}><X size={16} /></button>
        </header>
        <div className="media-viewer-stage">
          <button type="button" className="media-nav" aria-label="Previous image" disabled={index === 0} onClick={previous}><ChevronLeft size={20} /></button>
          <div
            ref={stage}
            className={`media-viewer-canvas${zoomed ? " zoomed" : ""}`}
            onWheel={event => zoomBy(event.deltaY < 0 ? 1.2 : 1 / 1.2, pointFor(event.clientX, event.clientY))}
            onDoubleClick={event => (zoomed ? setView({ ...FIT, id: image.id }) : zoomBy(2.5, pointFor(event.clientX, event.clientY)))}
            onPointerDown={event => {
              if (!zoomed) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { x: event.clientX, y: event.clientY, vx: current.x, vy: current.y };
            }}
            onPointerMove={event => {
              const start = drag.current;
              if (start) setView({ ...current, x: start.vx + event.clientX - start.x, y: start.vy + event.clientY - start.y, id: image.id });
            }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- served from the project's private storage */}
            <img key={image.id} src={fileUrl(image.id)} alt={image.name} draggable={false} style={{ transform: `translate(${current.x}px, ${current.y}px) scale(${current.zoom})` }} onLoad={event => setSize({ id: image.id, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
          </div>
          <button type="button" className="media-nav" aria-label="Next image" disabled={index === images.length - 1} onClick={next}><ChevronRight size={20} /></button>
        </div>
        <div className="media-viewer-tags">
          {image.tags.map(tag => (
            <span key={tag} className="media-tag">
              {tag}
              <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => onTags(image, image.tags.filter(t => t !== tag))}><X size={10} /></button>
            </span>
          ))}
          <form onSubmit={event => { event.preventDefault(); addTag(); }}>
            <input aria-label="Add tags" placeholder={image.tags.length ? "Add tag" : "Add tags, separated by commas"} value={tagText} maxLength={200} onChange={event => setTagText(event.target.value)} onBlur={addTag} />
          </form>
        </div>
        <footer>
          <span>{index + 1} of {images.length}</span>
          {known && <span>{describeSize(known.width, known.height)}</span>}
          <span>{formatSize(image.size)}</span>
          <span>{image.contentType.replace("image/", "").toUpperCase()}</span>
          <span>Added {new Date(image.createdAt).toLocaleString()}</span>
          <span className="media-spacer" />
          <span>Scroll or double-click to zoom, drag to move</span>
        </footer>
      </div>
    </Modal>
  );
}
