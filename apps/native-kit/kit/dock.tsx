"use client";
/**
 * <Dock> — a macOS-style app dock. Icons grow as the pointer passes over them,
 * hop when an app launches, and show a dot while it's running.
 *
 *   <Dock material="glass">
 *     <DockItem label="Mail" active={mailOpen} bounce={mailLaunches} onClick={openMail}>
 *       <img src="/mail.png" alt="" className="size-full rounded-[22%]" />
 *     </DockItem>
 *     <DockSeparator />
 *     <DockItem label="Trash">…</DockItem>
 *   </Dock>
 *
 * The magnification is driven by motion values, so moving the pointer doesn't
 * re-render anything. Holds still for visitors who prefer reduced motion, or
 * when you pass `still`.
 *
 * Needs the `motion` package. Loads only motion's small DOM-animation bundle.
 */
import * as React from "react";
import { AnimatePresence, LazyMotion, animate, domAnimation, m, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

type DockContextValue = { mouseX: MotionValue<number>; iconSize: number; magnification: number; distance: number; still: boolean };
const DockContext = React.createContext<DockContextValue | null>(null);

function useDock() {
  const dock = React.useContext(DockContext);
  if (!dock) throw new Error("<DockItem> must be inside a <Dock>");
  return dock;
}

export type DockProps = React.ComponentProps<"nav"> & {
  /** Override the app's material: "solid", "glass" or "frosted". */
  material?: Material;
  /** Resting icon size in px. Default 48. */
  iconSize?: number;
  /** Size in px of the icon right under the pointer. Default 74. */
  magnification?: number;
  /** How far in px from the pointer icons still grow. Default 150. */
  distance?: number;
  /** Turn off magnification and bounces. Reduced motion does this on its own. */
  still?: boolean;
};

export function Dock({ material, iconSize = 48, magnification = 74, distance = 150, still = false, className, style, children, onMouseMove, onMouseLeave, ...props }: DockProps) {
  const mouseX = useMotionValue(Infinity);
  const reduced = useReducedMotion();
  const value = React.useMemo(
    () => ({ mouseX, iconSize, magnification, distance, still: still || !!reduced }),
    [mouseX, iconSize, magnification, distance, still, reduced],
  );

  return (
    <DockContext.Provider value={value}>
      <LazyMotion features={domAnimation}>
      <nav
        data-slot="dock"
        aria-label="Applications"
        onMouseMove={(e) => { onMouseMove?.(e); mouseX.set(e.clientX); }}
        onMouseLeave={(e) => { onMouseLeave?.(e); mouseX.set(Infinity); }}
        className={cn(
          "surface flex h-[calc(var(--dock-icon)+18px)] w-fit items-end gap-2 rounded-2xl border px-2.5 py-2 shadow-lg",
          materialClass(material),
          className,
        )}
        style={{ "--dock-icon": `${iconSize}px`, ...style } as React.CSSProperties}
        {...props}
      >
        {children}
      </nav>
      </LazyMotion>
    </DockContext.Provider>
  );
}

export type DockItemProps = Omit<React.ComponentProps<typeof m.button>, "children" | "style"> & {
  /** The app's name, read by screen readers and shown on hover. */
  label: string;
  /** Show the running dot under the icon. */
  active?: boolean;
  /** Change this number (a launch count works) to make the icon hop once. */
  bounce?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

export function DockItem({ label, active, bounce, ref, className, style, children, ...props }: DockItemProps) {
  const { mouseX, iconSize, magnification, distance, still } = useDock();
  const local = React.useRef<HTMLButtonElement>(null);
  React.useImperativeHandle(ref, () => local.current!, []);

  const offset = useTransform(mouseX, (x) => {
    const box = local.current?.getBoundingClientRect();
    return box ? x - box.x - box.width / 2 : Infinity;
  });
  const size = useSpring(useTransform(offset, [-distance, 0, distance], [iconSize, magnification, iconSize]), { stiffness: 420, damping: 28, mass: 0.2 });
  const y = useMotionValue(0);

  React.useEffect(() => {
    if (still) { y.jump(0); return; }
    if (!bounce) return;
    const hop = animate(y, [0, -12, 0], { duration: 0.65, ease: "easeInOut" });
    return () => hop.stop();
  }, [bounce, still, y]);

  return (
    <m.button
      ref={local}
      type="button"
      data-slot="dock-item"
      aria-label={label}
      title={label}
      className={cn("relative grid shrink-0 place-items-center border-0 bg-transparent p-0", className)}
      style={{ width: still ? iconSize : size, height: still ? iconSize : size, y, ...style }}
      {...props}
    >
      {children}
      <AnimatePresence>
        {active && (
          <m.i
            data-slot="dock-indicator"
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-foreground opacity-75"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
          />
        )}
      </AnimatePresence>
    </m.button>
  );
}

export function DockSeparator({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dock-separator" role="separator" aria-orientation="vertical" className={cn("mx-0.5 h-[60%] w-px self-center bg-border", className)} {...props} />;
}
