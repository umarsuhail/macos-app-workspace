"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, Trash2, X } from "lucide-react";
import { downloadUrl, fileUrl, formatSize, type ImageItem } from "./api";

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
  close: () => void;
};

export function Viewer({ images, index, onIndex, onRename, onDelete, close }: ViewerProps) {
  const image = images[index];
  const [size, setSize] = useState<{ id: string; width: number; height: number } | null>(null);
  const inner = useRef<HTMLDivElement>(null);
  const previous = () => { if (index > 0) onIndex(index - 1); };
  const next = () => { if (index < images.length - 1) onIndex(index + 1); };

  // Otherwise the popup focuses the name field on opening, which would capture the arrow keys.
  useEffect(() => { inner.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).tagName === "INPUT" || document.querySelectorAll("dialog[open]").length > 1) return;
      if (event.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      if (event.key === "ArrowRight" && index < images.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onIndex]);

  function commitName(input: HTMLInputElement) {
    const name = input.value.trim();
    if (name && name !== image.name) onRename(image, name);
    else input.value = image.name;
  }

  return (
    <Modal title={image.name} className="media-viewer" close={close}>
      <div className="media-viewer-inner" ref={inner} tabIndex={-1}>
        <header>
          <input key={image.id} aria-label="Image name" defaultValue={image.name} spellCheck={false} onBlur={event => commitName(event.target)} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
          <a className="media-icon" href={downloadUrl(image.id)} aria-label="Download" title="Download"><Download size={15} /></a>
          <button type="button" className="media-icon" aria-label="Delete image" title="Delete" onClick={() => onDelete(image)}><Trash2 size={15} /></button>
          <button type="button" className="media-icon" aria-label="Close viewer" title="Close (Esc)" onClick={close}><X size={16} /></button>
        </header>
        <div className="media-viewer-stage">
          <button type="button" className="media-nav" aria-label="Previous image" disabled={index === 0} onClick={previous}><ChevronLeft size={20} /></button>
          {/* eslint-disable-next-line @next/next/no-img-element -- served from the project's private storage */}
          <img key={image.id} src={fileUrl(image.id)} alt={image.name} onLoad={event => setSize({ id: image.id, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
          <button type="button" className="media-nav" aria-label="Next image" disabled={index === images.length - 1} onClick={next}><ChevronRight size={20} /></button>
        </div>
        <footer>
          <span>{index + 1} of {images.length}</span>
          {size?.id === image.id && <span>{size.width} × {size.height}</span>}
          <span>{formatSize(image.size)}</span>
          <span>{image.contentType.replace("image/", "").toUpperCase()}</span>
          <span>{new Date(image.createdAt).toLocaleString()}</span>
        </footer>
      </div>
    </Modal>
  );
}
