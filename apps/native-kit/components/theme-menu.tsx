"use client";
import { Check, Monitor, Palette } from "lucide-react";
import { buttonVariants } from "../kit/button";
import { Popover, PopoverContent, PopoverTrigger } from "../kit/popover";
import { useTheme } from "../kit/theme";
import { themes, type ThemeName } from "../kit/themes";
import { cn } from "../kit/utils";

export const classicThemes = (Object.keys(themes) as ThemeName[]).filter((n) => themes[n].kind === "classic");
export const gradientThemes = (Object.keys(themes) as ThemeName[]).filter((n) => themes[n].kind === "gradient");

/** A theme's look in one small chip: background, text lines and its gradient. */
export function ThemeChip({ name, className }: { name: ThemeName; className?: string }) {
  const t = themes[name];
  return (
    <span
      aria-hidden="true"
      className={cn("relative flex h-9 w-full overflow-hidden rounded-md border", className)}
      style={{ backgroundColor: t.colors.background, borderColor: t.colors.border }}
    >
      <span className="flex flex-1 flex-col justify-center gap-1 px-2">
        <span className="h-1 w-3/4 rounded-full" style={{ backgroundColor: t.colors.foreground, opacity: 0.85 }} />
        <span className="h-1 w-1/2 rounded-full" style={{ backgroundColor: t.colors.mutedForeground }} />
      </span>
      <span className="w-7" style={{ backgroundImage: `linear-gradient(160deg, ${t.gradient.from}, ${t.gradient.via}, ${t.gradient.to})` }} />
    </span>
  );
}

function Group({ title, names }: { title: string; names: ThemeName[] }) {
  const { setting, setTheme } = useTheme();
  return (
    <div>
      <div className="mb-2 text-xs font-medium text-muted-foreground">{title}</div>
      <div role="radiogroup" aria-label={`${title} themes`} className="grid grid-cols-4 gap-2">
        {names.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={setting === n}
            onClick={() => setTheme(n)}
            className={cn(
              "group relative grid cursor-pointer gap-1 rounded-lg p-1 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              setting === n && "bg-accent"
            )}
          >
            <ThemeChip name={n} />
            <span className="flex items-center gap-1 px-0.5 text-[11px] font-medium capitalize">
              {n}
              {setting === n ? <Check className="size-3 text-primary" /> : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ThemeMenu() {
  const { theme, setting, setTheme } = useTheme();
  const t = themes[theme];
  return (
    <Popover>
      <PopoverTrigger aria-label="Theme" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 capitalize")}>
        <span
          aria-hidden="true"
          className="size-3.5 rounded-full ring-1 ring-black/10"
          style={{ backgroundImage: `linear-gradient(135deg, ${t.gradient.from}, ${t.gradient.via}, ${t.gradient.to})` }}
        />
        <span className="hidden @3xl:inline">{setting === "system" ? "System" : theme}</span>
        <Palette className="@3xl:hidden" />
      </PopoverTrigger>
      <PopoverContent align="end" className="grid max-h-[min(36rem,calc(100vh-2rem))] w-[22rem] gap-4">
        <Group title="Gradient" names={gradientThemes} />
        <Group title="Classic" names={classicThemes} />
        <button
          type="button"
          onClick={() => setTheme("system")}
          aria-pressed={setting === "system"}
          className={cn(
            "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent",
            setting === "system" && "bg-accent font-medium"
          )}
        >
          <Monitor className="size-4 text-muted-foreground" /> Follow the system (light / dark)
        </button>
      </PopoverContent>
    </Popover>
  );
}
