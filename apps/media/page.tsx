"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { Check, CircleAlert, FolderPlus, ImagePlus, LoaderCircle, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import { ACCEPTED_TYPES, ApiError, MAX_IMAGE_BYTES, createProject, deleteImage, deleteProject, fileUrl, formatSize, inBatches, listImages, listProjects, moveImage, renameImage, renameProject, uploadImage, type ImageItem, type Project } from "./api";
import { ConfirmDialog, Viewer } from "./viewer";
import "./media.css";

const LAST_PROJECT_KEY = "media-last-project";
const UPLOADS_AT_ONCE = 3;

type Upload = { id: string; name: string; state: "waiting" | "uploading" | "done" | "failed"; error?: string };
type PendingDelete = { kind: "project"; project: Project } | { kind: "images"; images: ImageItem[] };

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export default function MediaLibrary() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingImages, setLoadingImages] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const activeRef = useRef(activeId);
  const requestToken = useRef(0);
  const dragDepth = useRef(0);

  const active = projects?.find(project => project.id === activeId) ?? null;
  const viewerIndex = viewerId ? images.findIndex(image => image.id === viewerId) : -1;

  useEffect(() => { activeRef.current = activeId; }, [activeId]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await listProjects();
      setProjects(list);
      setLoadError(null);
      return list;
    } catch (error) {
      setLoadError(error instanceof ApiError ? error : new ApiError(0, message(error)));
      return null;
    }
  }, []);

  useEffect(() => {
    const start = async () => {
      const list = await refreshProjects();
      if (!list?.length) return;
      let saved: string | null = null;
      try { saved = localStorage.getItem(LAST_PROJECT_KEY); } catch { /* Opens the first project instead. */ }
      setActiveId(list.some(project => project.id === saved) ? saved : list[0].id);
    };
    void start();
  }, [refreshProjects]);

  const loadImages = useCallback(async (projectId: string, search: string, offset: number) => {
    const token = ++requestToken.current;
    setLoadingImages(true);
    try {
      const result = await listImages(projectId, offset, search);
      if (token !== requestToken.current) return;
      // New uploads shift the pages, so a later page can repeat images already shown.
      setImages(current => (offset ? [...current, ...result.images.filter(image => !current.some(item => item.id === image.id))] : result.images));
      setHasMore(result.hasMore);
    } catch (error) {
      if (token === requestToken.current) setNotice(message(error));
    } finally {
      if (token === requestToken.current) setLoadingImages(false);
    }
  }, []);

  // A short pause while typing, so a search doesn't send a request per keystroke.
  useEffect(() => {
    if (!activeId) return;
    const timer = setTimeout(() => void loadImages(activeId, query.trim(), 0), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [activeId, query, loadImages]);

  function openProject(id: string | null) {
    setActiveId(id);
    setImages([]);
    setHasMore(false);
    setQuery("");
    setSelected(new Set());
    setViewerId(null);
    try { if (id) localStorage.setItem(LAST_PROJECT_KEY, id); } catch { /* Only a convenience. */ }
  }

  async function addProject(event: FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    try {
      const project = await createProject(name);
      setProjects(current => [...(current ?? []), project].sort((a, b) => a.name.localeCompare(b.name)));
      setNewName("");
      openProject(project.id);
    } catch (error) { setNotice(message(error)); }
  }

  async function commitProjectName(project: Project, value: string) {
    setRenaming(null);
    const name = value.trim();
    if (!name || name === project.name) return;
    try {
      const saved = await renameProject(project.id, name);
      setProjects(current => (current ?? []).map(item => (item.id === project.id ? { ...item, name: saved } : item)).sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) { setNotice(message(error)); }
  }

  /* Uploading */

  function addFiles(files: File[]) {
    const projectId = activeRef.current;
    if (!projectId) { setNotice("Create a project first, then add images to it."); return; }
    if (!files.length) return;
    const items = files.map(file => {
      const problem = !ACCEPTED_TYPES.includes(file.type) ? "Only JPG, PNG, GIF, WebP and AVIF images can be uploaded." : file.size > MAX_IMAGE_BYTES ? "Images can be up to 25 MB." : undefined;
      return { file, upload: { id: crypto.randomUUID(), name: file.name, state: problem ? "failed" : "waiting", error: problem } as Upload };
    });
    setUploads(current => [...current.filter(item => item.state !== "done"), ...items.map(item => item.upload)]);
    const update = (id: string, change: Partial<Upload>) => setUploads(current => current.map(item => (item.id === id ? { ...item, ...change } : item)));

    void inBatches(items.filter(item => item.upload.state === "waiting"), UPLOADS_AT_ONCE, async ({ file, upload }) => {
      update(upload.id, { state: "uploading" });
      try {
        const image = await uploadImage(projectId, file);
        update(upload.id, { state: "done" });
        // The project stays fixed even if you switch away while this is running.
        if (activeRef.current === projectId) setImages(current => [image, ...current]);
        setProjects(current => (current ?? []).map(item => (item.id === projectId ? { ...item, imageCount: item.imageCount + 1, totalSize: item.totalSize + image.size } : item)));
      } catch (error) {
        update(upload.id, { state: "failed", error: message(error) });
        throw error;
      }
    });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    addFiles([...event.dataTransfer.files]);
  }
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

  const pasteHandler = useRef<(event: ClipboardEvent) => void>(() => {});
  useEffect(() => {
    pasteHandler.current = event => {
      const owner = root.current?.closest(".window");
      if (owner && !owner.classList.contains("window-focused")) return;
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, dialog")) return;
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length) { event.preventDefault(); addFiles(files); }
    };
  });
  useEffect(() => {
    const listener = (event: ClipboardEvent) => pasteHandler.current(event);
    window.addEventListener("paste", listener);
    return () => window.removeEventListener("paste", listener);
  }, []);

  /* Managing */

  function toggleSelected(id: string) {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function forget(ids: Set<string>, freedBytes: number, projectId: string) {
    setImages(current => current.filter(image => !ids.has(image.id)));
    setSelected(current => new Set([...current].filter(id => !ids.has(id))));
    setProjects(current => (current ?? []).map(item => (item.id === projectId ? { ...item, imageCount: item.imageCount - ids.size, totalSize: item.totalSize - freedBytes } : item)));
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    if (pendingDelete.kind === "project") {
      const { project } = pendingDelete;
      try {
        await deleteProject(project.id);
        const remaining = (projects ?? []).filter(item => item.id !== project.id);
        setProjects(remaining);
        if (activeId === project.id) openProject(remaining[0]?.id ?? null);
        setNotice(`Deleted "${project.name}".`);
      } catch (error) { setNotice(message(error)); }
    } else {
      const removed: ImageItem[] = [];
      const targets = pendingDelete.images;
      await inBatches(targets, 4, async image => { await deleteImage(image.id); removed.push(image); });
      if (removed.length) forget(new Set(removed.map(image => image.id)), removed.reduce((sum, image) => sum + image.size, 0), targets[0].projectId);
      if (viewerId && removed.some(image => image.id === viewerId)) {
        const next = images.filter(image => !removed.includes(image));
        setViewerId(next[Math.min(viewerIndex, next.length - 1)]?.id ?? null);
      }
      setNotice(removed.length === targets.length ? `Deleted ${plural(removed.length, "image")}.` : `Deleted ${removed.length} of ${targets.length} images. Try the rest again.`);
    }
    setBusy(false);
    setPendingDelete(null);
  }

  async function moveSelected(targetId: string) {
    if (!activeId || !targetId) return;
    const chosen = images.filter(image => selected.has(image.id));
    const moved: ImageItem[] = [];
    setBusy(true);
    await inBatches(chosen, 3, async image => { await moveImage(image.id, targetId); moved.push(image); });
    if (moved.length) {
      forget(new Set(moved.map(image => image.id)), moved.reduce((sum, image) => sum + image.size, 0), activeId);
      setProjects(current => (current ?? []).map(item => (item.id === targetId ? { ...item, imageCount: item.imageCount + moved.length, totalSize: item.totalSize + moved.reduce((sum, image) => sum + image.size, 0) } : item)));
    }
    const target = projects?.find(item => item.id === targetId)?.name;
    setNotice(moved.length === chosen.length ? `Moved ${plural(moved.length, "image")} to "${target}".` : `Moved ${moved.length} of ${chosen.length} images. Try the rest again.`);
    setBusy(false);
  }

  async function renameInViewer(image: ImageItem, name: string) {
    try {
      const saved = await renameImage(image.id, name);
      setImages(current => current.map(item => (item.id === image.id ? { ...item, name: saved } : item)));
    } catch (error) { setNotice(message(error)); }
  }

  /* Rendering */

  if (loadError && !projects) {
    return (
      <div className="media media-state" role="alert">
        <CircleAlert size={24} />
        <h2>The Media Library couldn&apos;t load</h2>
        <p>{loadError.message}</p>
        <button type="button" className="media-button" onClick={() => void refreshProjects()}>Try again</button>
      </div>
    );
  }
  if (!projects) return <div className="app-loading" aria-label="Loading"><span /><span /><span /></div>;

  const failedUploads = uploads.filter(item => item.state === "failed").length;
  const runningUploads = uploads.filter(item => item.state === "waiting" || item.state === "uploading").length;
  const visibleUploads = uploads.filter(item => item.state !== "done");

  return (
    <div className={`media${dragging ? " is-dragging" : ""}`} ref={root}
      onDragEnter={event => { if (hasFiles(event)) { event.preventDefault(); dragDepth.current++; setDragging(true); } }}
      onDragOver={event => { if (hasFiles(event)) event.preventDefault(); }}
      onDragLeave={event => { if (hasFiles(event) && --dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } }}
      onDrop={onDrop}>
      <div className="media-shell">
      <aside className="media-sidebar">
        <h2>Projects</h2>
        <nav aria-label="Projects">
          {projects.map(project => (
            <div key={project.id} className={`media-project${project.id === activeId ? " active" : ""}`}>
              {renaming === project.id ? (
                <input autoFocus aria-label="Project name" defaultValue={project.name} maxLength={120} onFocus={event => event.target.select()} onBlur={event => void commitProjectName(project, event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); if (event.key === "Escape") setRenaming(null); }} />
              ) : (
                <button type="button" className="media-project-open" aria-current={project.id === activeId} onClick={() => openProject(project.id)} onDoubleClick={() => setRenaming(project.id)}>
                  <span>{project.name}</span>
                  <small>{project.imageCount} · {formatSize(project.totalSize)}</small>
                </button>
              )}
              {renaming !== project.id && (
                <span className="media-project-actions">
                  <button type="button" className="media-icon" aria-label={`Rename ${project.name}`} title="Rename" onClick={() => setRenaming(project.id)}><Pencil size={12} /></button>
                  <button type="button" className="media-icon" aria-label={`Delete ${project.name}`} title="Delete project" onClick={() => setPendingDelete({ kind: "project", project })}><Trash2 size={12} /></button>
                </span>
              )}
            </div>
          ))}
        </nav>
        <form className="media-new-project" onSubmit={event => void addProject(event)}>
          <input aria-label="New project name" placeholder="New project" maxLength={120} value={newName} onChange={event => setNewName(event.target.value)} />
          <button type="submit" className="media-icon" aria-label="Create project" title="Create project" disabled={!newName.trim()}><FolderPlus size={15} /></button>
        </form>
      </aside>

      <section className="media-main" aria-label={active ? active.name : "Media Library"}>
        {!active ? (
          <div className="media-state">
            <FolderPlus size={26} />
            <h2>Create your first project</h2>
            <p>Images are kept per project. Name one in the sidebar to start uploading.</p>
          </div>
        ) : (
          <>
            <header className="media-toolbar">
              {selected.size > 0 ? (
                <>
                  <strong>{selected.size} selected</strong>
                  <button type="button" className="media-link" onClick={() => setSelected(new Set(images.map(image => image.id)))}>Select all</button>
                  <button type="button" className="media-link" onClick={() => setSelected(new Set())}>Clear</button>
                  <span className="media-spacer" />
                  {projects.length > 1 && (
                    <select aria-label="Move selected to project" value="" disabled={busy} onChange={event => void moveSelected(event.target.value)}>
                      <option value="">Move to…</option>
                      {projects.filter(project => project.id !== activeId).map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  )}
                  <button type="button" className="media-button danger" disabled={busy} onClick={() => setPendingDelete({ kind: "images", images: images.filter(image => selected.has(image.id)) })}><Trash2 size={13} /> Delete</button>
                </>
              ) : (
                <>
                  <h1>{active.name}</h1>
                  <small>{plural(active.imageCount, "image")} · {formatSize(active.totalSize)}</small>
                  <span className="media-spacer" />
                  <label className="media-search"><Search size={13} /><input aria-label="Search images" placeholder="Search images" value={query} onChange={event => setQuery(event.target.value)} /></label>
                  <button type="button" className="media-button primary" onClick={() => fileInput.current?.click()}><Upload size={13} /> Upload</button>
                </>
              )}
              <input ref={fileInput} hidden type="file" multiple accept={ACCEPTED_TYPES.join(",")} aria-label="Choose images" onChange={event => { addFiles([...(event.target.files ?? [])]); event.target.value = ""; }} />
            </header>

            <div className="media-scroll">
              {images.length > 0 ? (
                <div className="media-grid">
                  {images.map(image => (
                    <article key={image.id} className={`media-tile${selected.has(image.id) ? " selected" : ""}`}>
                      <button type="button" className="media-thumb" aria-label={`View ${image.name}`} onClick={() => setViewerId(image.id)}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- served from the project's private storage */}
                        <img src={fileUrl(image.id)} alt="" loading="lazy" decoding="async" />
                      </button>
                      <label className="media-check" title="Select">
                        <input type="checkbox" aria-label={`Select ${image.name}`} checked={selected.has(image.id)} onChange={() => toggleSelected(image.id)} />
                        <span>{selected.has(image.id) && <Check size={11} />}</span>
                      </label>
                      <div className="media-caption"><span title={image.name}>{image.name}</span><small>{formatSize(image.size)}</small></div>
                    </article>
                  ))}
                </div>
              ) : !loadingImages && (query ? (
                <div className="media-state"><p>No images match &ldquo;{query}&rdquo;.</p></div>
              ) : (
                <button type="button" className="media-dropzone" onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={26} />
                  <strong>Drop images here, paste them, or click to choose</strong>
                  <small>JPG, PNG, GIF, WebP or AVIF, up to 25 MB each</small>
                </button>
              ))}
              {hasMore && <button type="button" className="media-button media-more" disabled={loadingImages} onClick={() => activeId && void loadImages(activeId, query.trim(), images.length)}>{loadingImages ? "Loading…" : "Load more"}</button>}
            </div>
          </>
        )}

        {visibleUploads.length > 0 && (
          <div className="media-uploads" role="status">
            <div className="media-uploads-head">
              <strong>{runningUploads ? `Uploading ${plural(runningUploads, "image")}…` : `${plural(failedUploads, "image")} couldn't upload`}</strong>
              {!runningUploads && <button type="button" className="media-icon" aria-label="Dismiss upload list" onClick={() => setUploads([])}><X size={13} /></button>}
            </div>
            <ul>
              {visibleUploads.map(item => (
                <li key={item.id} className={item.state}>
                  {item.state === "failed" ? <CircleAlert size={13} /> : <LoaderCircle className={item.state === "uploading" ? "media-spin" : ""} size={13} />}
                  <span title={item.name}>{item.name}</span>
                  {item.error && <small>{item.error}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      </div>

      {dragging && <div className="media-drop-overlay" aria-hidden="true"><Upload size={28} /><span>{active ? `Drop to add to ${active.name}` : "Create a project first"}</span></div>}
      {notice && <div className="media-notice" role="status"><span>{notice}</span><button type="button" className="media-icon" aria-label="Dismiss" onClick={() => setNotice("")}><X size={12} /></button></div>}

      {viewerId && viewerIndex >= 0 && <Viewer images={images} index={viewerIndex} onIndex={index => setViewerId(images[index].id)} onRename={(image, name) => void renameInViewer(image, name)} onDelete={image => setPendingDelete({ kind: "images", images: [image] })} close={() => setViewerId(null)} />}
      {pendingDelete && (
        <ConfirmDialog
          busy={busy}
          title={pendingDelete.kind === "project" ? `Delete "${pendingDelete.project.name}"?` : `Delete ${plural(pendingDelete.images.length, "image")}?`}
          message={pendingDelete.kind === "project" ? `This permanently deletes the project and its ${plural(pendingDelete.project.imageCount, "image")}. This can't be undone.` : "This permanently deletes the files from storage. This can't be undone."}
          action={pendingDelete.kind === "project" ? "Delete project" : "Delete"}
          onConfirm={() => void confirmDelete()}
          close={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
