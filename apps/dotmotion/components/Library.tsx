"use client";
import { useEffect, useRef, useState } from "react";
import { download } from "../lib/export/raster";
import { parseSceneFile, removeSaved, sceneFile, upsertSaved, type SavedScene } from "../lib/project";
import { useStore } from "../lib/store";
import { cx, IconButton, Icons } from "./controls";
import { Thumb } from "./Sidebar";

const LIBRARY = "dotmotion-library-v1";

function readLibrary(): SavedScene[] {
  try {
    const list = JSON.parse(localStorage.getItem(LIBRARY) ?? "[]") as SavedScene[];
    return Array.isArray(list) ? list.filter((item) => item && item.scene && Array.isArray(item.scene.layers)) : [];
  } catch {
    return [];
  }
}

const fileName = (name: string) => (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scene") + ".dotmotion.json";
const when = (time: number) => new Date(time).toLocaleDateString([], { month: "short", day: "numeric" }) + " " + new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Saved scenes, kept in this browser, plus saving and opening scene files. */
export function Library({ saveRequest }: { saveRequest: number }) {
  const scene = useStore((s) => s.scene);
  const setScene = useStore((s) => s.setScene);
  const [list, setList] = useState<SavedScene[]>([]);
  // Which saved scene is open, so Save updates it instead of adding another.
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const load = () => setList(readLibrary());
    load();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function store(next: SavedScene[], text: string) {
    try {
      localStorage.setItem(LIBRARY, JSON.stringify(next));
      setList(next);
      setNotice({ text });
      return true;
    } catch {
      setNotice({ text: "Browser storage is full. Save the scene as a file instead, or delete a saved scene.", bad: true });
      return false;
    }
  }

  function save(asNew = false) {
    const id = asNew || !list.some((item) => item.id === openId) ? undefined : openId ?? undefined;
    const next = upsertSaved(list, scene, Date.now(), id);
    if (store(next, id ? `Saved "${next[0].name}"` : `Saved "${next[0].name}" to My scenes`)) setOpenId(next[0].id);
  }

  // Ctrl+S / ⌘S in the editor
  const lastRequest = useRef(saveRequest);
  useEffect(() => {
    if (saveRequest === lastRequest.current) return;
    lastRequest.current = saveRequest;
    save();
  });

  async function openFile(file: File) {
    try {
      const opened = parseSceneFile(await file.text());
      setScene(opened);
      setOpenId(null);
      setNotice({ text: `Opened "${opened.name}". Undo goes back to the scene before.` });
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : "That file couldn't be opened.", bad: true });
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => save()} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-bg" title="Save (Ctrl+S / ⌘S)">
          <Icons.Save /> Save
        </button>
        {openId ? (
          <button type="button" onClick={() => save(true)} className="cursor-pointer rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg">
            Save as new
          </button>
        ) : null}
        <IconButton label="Save as a file" onClick={() => download(sceneFile(scene), fileName(scene.name), "application/json")}>
          <Icons.Download />
        </IconButton>
        <IconButton label="Open a scene file" onClick={() => picker.current?.click()}>
          <Icons.Open />
        </IconButton>
        <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void openFile(file); }} />
      </div>
      {notice ? <p role="status" className={cx("text-xs", notice.bad ? "text-accent" : "text-muted")}>{notice.text}</p> : null}
      {list.length ? (
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2" aria-label="My scenes">
          {list.map((item) => (
            <li key={item.id} className={cx("group relative grid gap-1 rounded-2xl border p-2", item.id === openId ? "border-fg" : "border-line hover:border-muted")}>
              <button type="button" onClick={() => { setScene(item.scene); setOpenId(item.id); }} className="grid cursor-pointer gap-1 text-left" title={`Open "${item.name}"`}>
                <span className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#050505]"><Thumb scene={item.scene} /></span>
                <span className="truncate px-1 text-xs text-fg">{item.name}</span>
                <span className="truncate px-1 font-mono text-[9px] uppercase tracking-wider text-muted">{when(item.savedAt)}</span>
              </button>
              <span className={cx("absolute right-1 top-1", confirm === item.id ? "" : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100")}>
                {confirm === item.id ? (
                  <button type="button" onClick={() => { if (store(removeSaved(list, item.id), `Deleted "${item.name}"`)) { if (openId === item.id) setOpenId(null); setConfirm(null); } }} onBlur={() => setConfirm(null)}
                    className="cursor-pointer rounded-full bg-accent px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-white">
                    Delete?
                  </button>
                ) : (
                  <IconButton label={`Delete "${item.name}"`} onClick={() => setConfirm(item.id)}><Icons.Trash /></IconButton>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">Scenes you save appear here, kept in this browser. Save a file to keep one anywhere else.</p>
      )}
    </div>
  );
}
