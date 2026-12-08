/**
 * <Aurora> — a slow-moving, theme-colored background. It's what glass blurs:
 * put it behind glass surfaces and they come alive.
 *
 *   <div className="relative">
 *     <Aurora />
 *     <Card material="glass">…</Card>
 *   </div>
 *
 * Pure CSS (works as a Server Component), GPU-friendly, and it stops moving
 * when the visitor prefers reduced motion. Colors come from the theme's `aurora`.
 */
import { cn } from "./utils";

export type AuroraProps = {
  /** "fixed" covers the whole viewport behind the page. Default "absolute" fills the parent. */
  position?: "absolute" | "fixed";
  /** How strong the colors are. Default "normal". */
  intensity?: "subtle" | "normal" | "vivid";
  className?: string;
};

const strength = { subtle: 0.45, normal: 1, vivid: 1.45 };

export function Aurora({ position = "absolute", intensity = "normal", className }: AuroraProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="aurora"
      className={cn("pointer-events-none inset-0 -z-10 overflow-hidden", position, className)}
      style={{ opacity: `calc(var(--aurora-opacity) * ${strength[intensity]})` }}
    >
      <div className="absolute -left-[15%] -top-[25%] h-[70%] w-[60%] rounded-full bg-aurora-1 blur-[90px] animate-aurora-1 motion-reduce:animate-none" />
      <div className="absolute -right-[15%] top-[5%] h-[65%] w-[55%] rounded-full bg-aurora-2 blur-[90px] animate-aurora-2 motion-reduce:animate-none" />
      <div className="absolute -bottom-[30%] left-[20%] h-[70%] w-[60%] rounded-full bg-aurora-3 blur-[100px] animate-aurora-3 motion-reduce:animate-none" />
    </div>
  );
}
