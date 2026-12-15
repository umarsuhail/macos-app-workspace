"use client";
/**
 * ThemePicker — swatches that switch the theme, like DaisyUI's theme controller.
 * ThemeSelect — a compact dropdown for headers.
 * MaterialPicker — Solid / Glass / Frosted segmented control.
 */
import * as React from "react";
import { useTheme, type ThemeSetting } from "./theme";
import { materials, themes, type ThemeName } from "./themes";
import { cn } from "./utils";

export type ThemePickerProps = {
  /** Show a "System" option that follows the device's dark mode. Default true. */
  includeSystem?: boolean;
  /** Limit the list to some themes. Default: all. */
  only?: ThemeName[];
  className?: string;
};

function Swatch({ name }: { name: ThemeName }) {
  const c = themes[name].colors;
  const g = themes[name].gradient;
  return (
    <span
      className="flex h-10 w-16 overflow-hidden rounded-md border"
      style={{ backgroundColor: c.background, borderColor: c.border }}
    >
      <span className="flex flex-1 flex-col justify-center gap-1 px-1.5">
        <span className="h-1.5 rounded-full" style={{ backgroundColor: c.foreground, opacity: 0.8 }} />
        <span className="h-1.5 w-2/3 rounded-full" style={{ backgroundColor: c.mutedForeground }} />
      </span>
      {themes[name].kind === "gradient" ? (
        <span
          className="w-6"
          style={{ backgroundImage: `linear-gradient(160deg, ${g.from}, ${g.via}, ${g.to})` }}
        />
      ) : (
        <>
          <span className="w-3" style={{ backgroundColor: c.primary }} />
          <span className="w-3" style={{ backgroundColor: c.accent }} />
        </>
      )}
    </span>
  );
}

export function ThemePicker({ includeSystem = true, only, className }: ThemePickerProps) {
  const { setting, setTheme, themeNames } = useTheme();
  const list = only ?? themeNames;
  const options: ThemeSetting[] = includeSystem ? ["system", ...list] : list;

  return (
    <div role="radiogroup" aria-label="Theme" className={cn("flex flex-wrap gap-2", className)}>
      {options.map((name) => {
        const selected = setting === name;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(name)}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 p-1.5 transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "border-primary" : "border-transparent hover:border-border"
            )}
          >
            {name === "system" ? (
              <span className="flex h-10 w-16 overflow-hidden rounded-md border border-border">
                <span className="flex-1" style={{ backgroundColor: themes.light.colors.background }} />
                <span className="flex-1" style={{ backgroundColor: themes.dark.colors.background }} />
              </span>
            ) : (
              <Swatch name={name} />
            )}
            <span
              className={cn("text-xs capitalize", selected ? "font-semibold text-foreground" : "text-muted-foreground")}
            >
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeSelect({ className }: { className?: string }) {
  const { setting, setTheme, themeNames } = useTheme();
  return (
    <select
      aria-label="Theme"
      value={setting}
      onChange={(e) => setTheme(e.target.value as ThemeSetting)}
      className={cn(
        "surface-control h-9 cursor-pointer rounded-md border border-input px-2 text-sm capitalize text-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <option value="system">System</option>
      {themeNames.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  );
}

export function MaterialPicker({ className }: { className?: string }) {
  const { material, setMaterial } = useTheme();
  return (
    <div role="radiogroup" aria-label="Material" className={cn("surface-muted inline-flex rounded-lg p-1", className)}>
      {materials.map((m) => {
        const selected = material === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setMaterial(m)}
            className={cn(
              "h-7 cursor-pointer rounded-md px-3 text-xs font-medium capitalize transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "surface-control text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {m}
          </button>
        );
      })}
    </div>
  );
}
