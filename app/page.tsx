"use client";

import { Suspense, memo, useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m, useAnimate, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { Command, Maximize2, Minus, Moon, Pause, Play, Search, Sun, X } from "lucide-react";
import { AppIcon, apps, appsById, type AppDefinition } from "@/lib/app-registry";
import CinematicBackground from "./cinematic-background";
import { DesktopMenu, useRecentApps, wantsNativeMenu } from "./desktop-menu";
import { ThemeMenu, useTheme } from "./theme-menu";

type AppId = string;

type Point = { x: number; y: number };
// dock: offset from the window's centre to its dock icon, used to zoom in from / minimize into the dock
type Win = Point & { w: number; h: number; minimized: boolean; maximized: boolean; dock: Point };
type Drag = { id: AppId; mode: "move" | "resize"; startX: number; startY: number; origin: Win };
const MENU_BAR = 34, MIN_W = 420, MIN_H = 300;
const spring = { type: "spring", stiffness: 380, damping: 34, mass: .9 } as const;
const genie = { type: "spring", stiffness: 260, damping: 30 } as const;

function LoadingApp() { return <div className="app-loading" aria-label="Loading app"><span /><span /><span /></div>; }
// Memoised: `app` never changes, so moving, resizing or focusing a window, the clock
// and the dock don't re-render the apps inside the windows.
const WindowContent = memo(function WindowContent({ app }: { app: AppDefinition }) {
  const App = app.component;
  return <Suspense fallback={<LoadingApp />}><App /></Suspense>;
});
const clock = new Intl.DateTimeFormat("en", { weekday: "short", hour: "numeric", minute: "2-digit" });
const formatTime = () => clock.format(new Date());

function DockIcon({ mouseX, bounce, still, iconRef, children, ...props }: { mouseX: MotionValue<number>; bounce?: number; still?: boolean; iconRef?: (el: HTMLElement | null) => void; children: React.ReactNode } & Omit<React.ComponentProps<typeof m.button>, "children">) {
  const [scope, animate] = useAnimate<HTMLButtonElement>();
  const distance = useTransform(mouseX, x => { const box = scope.current?.getBoundingClientRect(); return box ? x - box.x - box.width / 2 : Infinity; });
  const size = useSpring(useTransform(distance, [-150, 0, 150], [48, 74, 48]), { stiffness: 420, damping: 28, mass: .2 });
  useEffect(() => {
    if (bounce && !still) {
      const playback = animate(scope.current, { y: [0, -12, 0] }, { duration: .65, ease: "easeInOut" });
      return () => { playback.stop(); };
    }
    if (still) animate(scope.current, { y: 0 }, { duration: 0 });
  }, [bounce, still, animate, scope]);
  useEffect(() => { iconRef?.(scope.current); });
  return <m.button ref={scope} style={{ width: still ? 48 : size, height: still ? 48 : size }} {...props}>{children}</m.button>;
}

// Mounted only while open, so the search starts empty each time.
function Launcher({ still, running, onLaunch }: { still: boolean; running: (id: AppId) => boolean; onLaunch: (id: AppId) => void }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = term ? apps.filter(app => app.name.toLowerCase().includes(term) || app.id.includes(term)) : apps;
  return (
    <m.div className="launcher glass" role="dialog" aria-label="App launcher" initial={{ opacity: 0, scale: still ? 1 : .97, filter: still ? "none" : "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: still ? 1 : .98, filter: still ? "none" : "blur(8px)", transition: { duration: still ? 0 : .25 } }} transition={{ duration: still ? 0 : .55, ease: [.16, 1, .3, 1] }}>
      <label className="launcher-search"><Search size={16} /><input autoFocus value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && matches[0]) onLaunch(matches[0].id); }} placeholder="Jump to an app" aria-label="Search apps" spellCheck={false} /><kbd>⌘ K</kbd></label>
      <div className="launcher-grid">{matches.map((app, index) => { const id = app.id; return <m.button key={id} onClick={() => onLaunch(id)} initial={{ opacity: 0, y: still ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={still ? { duration: 0 } : { duration: .5, delay: .06 * index, ease: [.16, 1, .3, 1] }} whileHover={{ y: still ? 0 : -3 }} whileTap={{ scale: still ? 1 : .94 }}><AppIcon app={app} /><strong>{app.name}</strong><small>{running(id) ? "Running" : "Open"}</small></m.button>; })}</div>
      {!matches.length && <p className="launcher-empty">No apps match “{query.trim()}”</p>}
    </m.div>
  );
}

export default function Home() {
  const [windows, setWindows] = useState<Partial<Record<AppId, Win>>>({});
  const [stack, setStack] = useState<AppId[]>([]); // open windows, back to front
  const [focused, setFocused] = useState<AppId | null>(null);
  const [selectedIcon, setSelectedIcon] = useState<AppId | null>(null);
  const [dark, setDark] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(true);
  const [motionPaused, setMotionPaused] = useState(false);
  const still = motionPaused || !!prefersReducedMotion;
  const [sceneCue, setSceneCue] = useState(0);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [now, setNow] = useState(formatTime);
  const [viewport, setViewport] = useState({ w: 1440, h: 900 });
  const [dragging, setDragging] = useState(false);
  const [bounces, setBounces] = useState<Partial<Record<AppId, number>>>({});
  const [contextMenu, setContextMenu] = useState<(Point & { key: number }) | null>(null);
  const dismissContextMenu = useCallback(() => setContextMenu(null), []);
  const { recents, remember } = useRecentApps();
  const { theme, chooseTheme } = useTheme();
  const [themeMenu, setThemeMenu] = useState<Point | null>(null);
  const dismissThemeMenu = useCallback(() => setThemeMenu(null), []);
  const windowMenuButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const dockIcons = useRef<Partial<Record<AppId, HTMLElement | null>>>({});
  const windowEls = useRef<Partial<Record<AppId, HTMLElement | null>>>({});
  const dockMouseX = useMotionValue(Infinity);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(preference.matches);
    syncPreference();
    preference.addEventListener("change", syncPreference);
    return () => preference.removeEventListener("change", syncPreference);
  }, []);
  useEffect(() => { const timer = setInterval(() => setNow(formatTime()), 15000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    onResize(); window.addEventListener("resize", onResize); return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setLauncherOpen(v => !v); }
      if (event.key === "Escape") setLauncherOpen(false);
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  function dockOffset(id: AppId, box: { x: number; y: number; w: number; h: number }): Point {
    const icon = dockIcons.current[id]?.getBoundingClientRect();
    if (!icon) return { x: 0, y: window.innerHeight / 2 };
    return { x: icon.x + icon.width / 2 - (box.x + box.w / 2), y: icon.y + icon.height / 2 - (box.y + box.h / 2) };
  }
  function measured(id: AppId, win: Win) {
    const box = windowEls.current[id]?.getBoundingClientRect();
    return box ? { x: box.x, y: box.y, w: box.width, h: box.height } : win;
  }
  function update(id: AppId, change: (win: Win) => Win) { setWindows(current => current[id] ? { ...current, [id]: change(current[id]) } : current); }
  function focus(id: AppId) { if (focused !== id || stack.at(-1) !== id) { setStack(s => [...s.filter(item => item !== id), id]); setFocused(id); } }
  function nextFocus(exclude: AppId) { return [...stack].reverse().find(id => id !== exclude && windows[id] && !windows[id].minimized) ?? null; }
  function launch(id: AppId) {
    remember(id);
    setSceneCue(value => value + 1);
    const existing = windows[id];
    if (existing) update(id, win => ({ ...win, minimized: false }));
    else {
      const offset = Object.keys(windows).length * 28;
      const w = Math.min(1040, window.innerWidth - 120), h = Math.min(680, window.innerHeight - 160);
      const x = Math.max(10, (window.innerWidth - w) / 2 - 56 + offset), y = Math.max(MENU_BAR + 10, (window.innerHeight - h) / 2 - 40 + offset);
      setWindows(current => ({ ...current, [id]: { x, y, w, h, minimized: false, maximized: false, dock: dockOffset(id, { x, y, w, h }) } }));
      setBounces(b => ({ ...b, [id]: (b[id] ?? 0) + 1 }));
    }
    setStack(s => [...s.filter(item => item !== id), id]); setFocused(id); setLauncherOpen(false); setSelectedIcon(null);
  }
  function close(id: AppId) {
    setWindows(current => { const next = { ...current }; delete next[id]; return next; });
    setStack(s => s.filter(item => item !== id));
    if (focused === id) setFocused(nextFocus(id));
  }
  function closeAll() { setWindows({}); setStack([]); setFocused(null); }
  function openContextMenu(event: ReactMouseEvent<HTMLElement>) {
    if (wantsNativeMenu(event.target as Element)) return;
    event.preventDefault();
    setThemeMenu(null);
    setContextMenu({ x: event.clientX, y: event.clientY, key: event.timeStamp });
  }
  function toggleThemeMenu(event: ReactMouseEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setThemeMenu(open => open ? null : { x: box.left, y: box.bottom + 6 });
  }
  function minimize(id: AppId) { update(id, win => ({ ...win, minimized: true, dock: dockOffset(id, measured(id, win)) })); if (focused === id) setFocused(nextFocus(id)); }
  function toggleMaximize(id: AppId) { update(id, win => ({ ...win, maximized: !win.maximized })); focus(id); }

  function startDrag(event: ReactPointerEvent<HTMLElement>, id: AppId, mode: Drag["mode"]) {
    const win = windows[id];
    if (!win || event.button !== 0 || win.maximized || (event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, mode, startX: event.clientX, startY: event.clientY, origin: win }; setDragging(true);
  }
  function onDrag(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current; if (!current) return;
    const dx = event.clientX - current.startX, dy = event.clientY - current.startY, o = current.origin;
    update(current.id, win => current.mode === "move"
      ? { ...win, x: Math.min(Math.max(o.x + dx, 100 - o.w), window.innerWidth - 100), y: Math.min(Math.max(o.y + dy, MENU_BAR), window.innerHeight - 60) }
      : { ...win, w: Math.max(MIN_W, o.w + dx), h: Math.max(MIN_H, o.h + dy) });
  }
  const endDrag = () => { drag.current = null; setDragging(false); };
  const dragHandlers = { onPointerMove: onDrag, onPointerUp: endDrag, onPointerCancel: endDrag };

  return (
    // LazyMotion with `m` components bundles only the animation features the desktop
    // uses (no layout animations or drag). Not `strict`, so an app inside a window can
    // still use a full `motion` component.
    <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion={still ? "always" : "user"}>
    <main className={`${dark ? "desktop dark" : "desktop"}${still ? " motion-paused" : ""}`} data-theme={theme.image ? theme.id : undefined} onPointerDown={event => { if (event.target === event.currentTarget) { setFocused(null); setSelectedIcon(null); setLauncherOpen(false); } }} onContextMenu={openContextMenu}>
      <AnimatePresence initial={false}>
        <m.div key={theme.id} className="wallpaper-layer" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : .6 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- full-screen wallpaper from /public; next/image adds nothing here */}
          {theme.image ? <img src={theme.image} alt="" draggable={false} /> : <CinematicBackground paused={still} dark={dark} focused={!!focused || launcherOpen} cue={sceneCue} />}
        </m.div>
      </AnimatePresence>
      <div className="wallpaper-atmosphere" aria-hidden="true"><div className="time-ring ring-outer" /><div className="time-ring ring-inner" /></div>
      <div className="cinematic-reveal" aria-hidden="true" />
      <header className="menu-bar glass">
        <div className="menu-left"><button className="brand-mark" onClick={() => setLauncherOpen(v => !v)} aria-label="Open app launcher"><Command size={17} /></button><AnimatePresence mode="popLayout" initial={false}><m.strong key={focused ?? "desktop"} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: .16 }}>{focused ? appsById[focused].name : "Workspace"}</m.strong></AnimatePresence><button ref={windowMenuButton} className="window-menu-trigger" onClick={toggleThemeMenu} aria-haspopup="menu" aria-expanded={!!themeMenu}>Window</button></div>
        <div className="menu-right"><button onClick={() => setMotionPaused(v => !v)} disabled={!!prefersReducedMotion} aria-label={prefersReducedMotion ? "Reduced motion enabled by system" : motionPaused ? "Resume motion" : "Pause motion"} aria-pressed={still} title={prefersReducedMotion ? "Reduced motion enabled by system" : motionPaused ? "Resume motion" : "Pause motion"}>{still ? <Play size={13} /> : <Pause size={13} />}</button><m.button whileTap={{ scale: .85, rotate: -20 }} onClick={() => setDark(v => !v)} aria-label="Toggle theme">{dark ? <Sun size={15} /> : <Moon size={15} />}</m.button><span suppressHydrationWarning>{now}</span></div>
      </header>
      <div className="desktop-icons">{apps.map(app => { const id = app.id; return <m.button key={id} whileTap={{ scale: .94 }} className={selectedIcon === id ? "selected" : ""} onClick={() => { setSelectedIcon(id); setFocused(null); }} onDoubleClick={() => launch(id)} onKeyDown={event => event.key === "Enter" && launch(id)} aria-label={`Open ${app.name}`}><AppIcon app={app} /><small>{app.name}</small></m.button>; })}</div>
      <div className="window-layer">
        <AnimatePresence>
          {apps.filter(app => windows[app.id]).map(app => {
            const id = app.id, win = windows[id]!;
            const className = ["window", "glass", focused === id && "window-focused", win.maximized && "window-max", win.minimized && "window-min"].filter(Boolean).join(" ");
            const frame = win.maximized ? { left: 8, top: MENU_BAR + 8, width: viewport.w - 16, height: viewport.h - MENU_BAR - 16 } : { left: win.x, top: win.y, width: win.w, height: win.h };
            const intoDock = { x: still ? 0 : win.dock.x, y: still ? 0 : win.dock.y, scale: still ? 1 : .06, opacity: 0, filter: still ? "none" : "blur(6px)" };
            return (
              <m.section key={id} ref={el => { windowEls.current[id] = el; }} className={className} style={{ zIndex: stack.indexOf(id) + 1, transformOrigin: "50% 50%" }}
                initial={{ x: 0, y: still ? 0 : 20, scale: still ? 1 : .96, opacity: 0, filter: still ? "none" : "blur(12px)", ...frame }}
                animate={win.minimized ? { ...intoDock, ...frame, transitionEnd: { visibility: "hidden" } } : { x: 0, y: 0, scale: 1, opacity: 1, filter: "blur(0px)", visibility: "visible", ...frame }}
                exit={{ scale: still ? 1 : .98, opacity: 0, filter: still ? "none" : "blur(8px)", transition: { duration: still ? 0 : .28, ease: [.4, 0, 1, 1] } }}
                transition={still ? { duration: 0 } : { ...genie, scale: { duration: .65, ease: [.16, 1, .3, 1] }, filter: { duration: .6 }, left: dragging ? { duration: 0 } : spring, top: dragging ? { duration: 0 } : spring, width: dragging ? { duration: 0 } : spring, height: dragging ? { duration: 0 } : spring, opacity: { duration: .4 } }}
                onPointerDown={() => focus(id)} aria-label={`${app.name} window`} aria-hidden={win.minimized}>
                <div className="title-bar" onPointerDown={event => startDrag(event, id, "move")} onDoubleClick={event => !(event.target as HTMLElement).closest("button") && toggleMaximize(id)} {...dragHandlers}>
                  <div className="traffic-lights"><button className="traffic close" onClick={() => close(id)} aria-label="Close window"><X size={9} /></button><button className="traffic minimize" onClick={() => minimize(id)} aria-label="Minimize window"><Minus size={9} /></button><button className="traffic maximize" onClick={() => toggleMaximize(id)} aria-label="Maximize window"><Maximize2 size={8} /></button></div>
                  <div className="window-title"><AppIcon app={app} />{app.name}</div>
                </div>
                <div className="app-viewport"><WindowContent app={app} /></div>
                <div className="resize-handle" onPointerDown={event => startDrag(event, id, "resize")} {...dragHandlers} />
              </m.section>
            );
          })}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {launcherOpen && <m.div key="launcher-backdrop" className="launcher-backdrop" aria-hidden="true" onPointerDown={() => setLauncherOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : .4 }} />}
        {launcherOpen && <Launcher key="launcher" still={still} running={id => !!windows[id]} onLaunch={launch} />}
      </AnimatePresence>
      <nav className="dock glass" aria-label="Applications" onMouseMove={event => dockMouseX.set(event.clientX)} onMouseLeave={() => dockMouseX.set(Infinity)}>
        {apps.map(app => { const id = app.id; return <DockIcon key={id} mouseX={dockMouseX} still={still} bounce={bounces[id]} iconRef={el => { dockIcons.current[id] = el; }} onClick={() => launch(id)} aria-label={app.name} title={app.name}><AppIcon app={app} /><AnimatePresence>{windows[id] && <m.i initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} />}</AnimatePresence></DockIcon>; })}
        <div className="dock-divider" />
        <DockIcon mouseX={dockMouseX} still={still} onClick={() => setLauncherOpen(v => !v)} aria-label="All apps" title="All apps"><span className="launchpad"><span /><span /><span /><span /></span></DockIcon>
      </nav>
      <AnimatePresence>
        {contextMenu && <DesktopMenu key={contextMenu.key} x={contextMenu.x} y={contextMenu.y} still={still} recents={recents} hasWindows={stack.length > 0} onOpenApp={launch} onCloseAll={closeAll} onRestart={() => window.location.reload()} onDismiss={dismissContextMenu} />}
        {themeMenu && <ThemeMenu key="theme-menu" x={themeMenu.x} y={themeMenu.y} still={still} current={theme} trigger={windowMenuButton} onChoose={chooseTheme} onDismiss={dismissThemeMenu} />}
      </AnimatePresence>
    </main>
    </MotionConfig>
    </LazyMotion>
  );
}
