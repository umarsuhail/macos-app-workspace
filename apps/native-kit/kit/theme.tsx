"use client";
/**
 * ThemeProvider — DaisyUI-style themes + materials for Next.js.
 *
 *  - Theme:    sets data-theme="<name>" on <html>     → colors
 *  - Material: sets data-material="<name>" on <html>  → solid, glass or frosted surfaces
 *
 * kit.css turns both into Tailwind classes. Pair with <ThemeScript /> in <head>
 * so the saved choice shows before React loads (no flash).
 *
 * Embedding the kit in part of a page? Use kit.scoped.css, wrap that part in
 * <div ref={ref} className="nk-root"> and pass target={ref}: the attributes then
 * go on that element and the rest of the page keeps its own styles.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Material, materials, ThemeColors, ThemeName, themeNames, themes } from "./themes";

export type ThemeSetting = ThemeName | "system";

type ThemeContextValue = {
  /** The theme actually showing. */
  theme: ThemeName;
  /** What was chosen — a theme name or "system". */
  setting: ThemeSetting;
  setTheme: (setting: ThemeSetting) => void;
  /** solid | glass | frosted */
  material: Material;
  setMaterial: (material: Material) => void;
  /** Hex values of the active theme, for canvas, charts or inline styles. */
  colors: ThemeColors;
  dark: boolean;
  themeNames: ThemeName[];
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const QUERY = "(prefers-color-scheme: dark)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const useSystemDark = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);

const isSetting = (v: unknown): v is ThemeSetting =>
  v === "system" || (typeof v === "string" && v in themes);
const isMaterial = (v: unknown): v is Material => materials.includes(v as Material);

export type ThemeProviderProps = {
  children: React.ReactNode;
  /** Theme for first-time visitors. Default "system". */
  defaultTheme?: ThemeSetting;
  /** Material for first-time visitors. Default "solid". */
  defaultMaterial?: Material;
  /** localStorage key prefix. Must match <ThemeScript>. Saves "<key>" and "<key>-material". */
  storageKey?: string;
  /** Themes used for "system" in light and dark mode. */
  lightTheme?: ThemeName;
  darkTheme?: ThemeName;
  /** Element that gets data-theme and data-material. Default <html>. */
  target?: React.RefObject<HTMLElement | null>;
};

export function ThemeProvider({
  children,
  defaultTheme = "system",
  defaultMaterial = "solid",
  storageKey = "nk-theme",
  lightTheme = "light",
  darkTheme = "dark",
  target,
}: ThemeProviderProps) {
  const [setting, setSetting] = useState<ThemeSetting>(defaultTheme);
  const [material, setMaterialState] = useState<Material>(defaultMaterial);
  const systemDark = useSystemDark();

  // Read the saved choice after hydration, so server and first client render match
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (isSetting(saved)) setSetting(saved);
      const savedMaterial = localStorage.getItem(`${storageKey}-material`);
      if (isMaterial(savedMaterial)) setMaterialState(savedMaterial);
    } catch {}
  }, [storageKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const theme: ThemeName = setting === "system" ? (systemDark ? darkTheme : lightTheme) : setting;

  useEffect(() => {
    (target?.current ?? document.documentElement).setAttribute("data-theme", theme);
  }, [theme, target]);

  useEffect(() => {
    (target?.current ?? document.documentElement).setAttribute("data-material", material);
  }, [material, target]);

  const setTheme = useCallback(
    (next: ThemeSetting) => {
      setSetting(next);
      try {
        localStorage.setItem(storageKey, next);
      } catch {}
    },
    [storageKey]
  );

  const setMaterial = useCallback(
    (next: Material) => {
      setMaterialState(next);
      try {
        localStorage.setItem(`${storageKey}-material`, next);
      } catch {}
    },
    [storageKey]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setting,
      setTheme,
      material,
      setMaterial,
      colors: themes[theme].colors,
      dark: themes[theme].dark,
      themeNames,
    }),
    [theme, setting, setTheme, material, setMaterial]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
