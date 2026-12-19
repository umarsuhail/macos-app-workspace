/**
 * The logic behind the theme builder: WCAG contrast checks for every text pair a theme
 * uses, fixes that change only lightness, a whole theme from one brand color, and
 * exports as CSS variables, a CSS block and a themes.ts entry.
 */
import { themes, type ThemeColors, type ThemeDefinition } from "../kit/themes";

export type Hsl = { h: number; s: number; l: number };

export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${raw.split("").map((c) => c + c).join("")}`;
  if (/^[0-9a-f]{6}$/.test(raw)) return `#${raw}`;
  return null;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt((normalizeHex(hex) ?? "#000000").slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

const hsl = (h: number, s: number, l: number) => hslToHex({ h, s: s / 100, l: l / 100 });

/** WCAG relative luminance. */
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 1000) / 1000;
}

export type Level = "AAA" | "AA" | "Large text only" | "Fails";
export const wcagLevel = (ratio: number): Level => (ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "Large text only" : "Fails");

/**
 * Moves a color's lightness away from the background until it reaches the target
 * contrast, keeping hue and saturation, and stopping as soon as it passes.
 */
export function fixContrast(fg: string, bg: string, target = 4.5): string {
  if (contrastRatio(fg, bg) >= target) return normalizeHex(fg) ?? fg;
  const base = hexToHsl(fg);
  const tryDirection = (towards: 0 | 1) => {
    const extreme = hslToHex({ ...base, l: towards });
    if (contrastRatio(extreme, bg) < target) return null;
    let near = base.l;
    let far = towards as number;
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2;
      if (contrastRatio(hslToHex({ ...base, l: mid }), bg) >= target) far = mid;
      else near = mid;
    }
    return hslToHex({ ...base, l: far });
  };
  const darkBg = luminance(bg) < 0.18;
  const first = tryDirection(darkBg ? 1 : 0) ?? tryDirection(darkBg ? 0 : 1);
  if (first) return first;
  return contrastRatio("#ffffff", bg) > contrastRatio("#000000", bg) ? "#ffffff" : "#000000";
}

type ColorKey = keyof ThemeColors;
export type TokenRef = ColorKey | "gradient.foreground" | "gradient.stops";

/** Text pairs to check. `min` is 4.5 for text and 3 for focus rings and large UI. */
export const PAIRS: { fg: TokenRef; bg: ColorKey | "gradient.stops"; label: string; min: number }[] = [
  { fg: "foreground", bg: "background", label: "Body text", min: 4.5 },
  { fg: "cardForeground", bg: "card", label: "Text on cards", min: 4.5 },
  { fg: "mutedForeground", bg: "background", label: "Secondary text", min: 4.5 },
  { fg: "mutedForeground", bg: "muted", label: "Secondary text on muted", min: 4.5 },
  { fg: "primaryForeground", bg: "primary", label: "Primary buttons", min: 4.5 },
  { fg: "secondaryForeground", bg: "secondary", label: "Secondary buttons", min: 4.5 },
  { fg: "accentForeground", bg: "accent", label: "Hover and selected items", min: 4.5 },
  { fg: "destructiveForeground", bg: "destructive", label: "Destructive buttons", min: 4.5 },
  { fg: "successForeground", bg: "success", label: "Success", min: 4.5 },
  { fg: "warningForeground", bg: "warning", label: "Warning", min: 4.5 },
  { fg: "infoForeground", bg: "info", label: "Info", min: 4.5 },
  { fg: "gradient.foreground", bg: "gradient.stops", label: "Text on the gradient", min: 4.5 },
  { fg: "primary", bg: "background", label: "Primary as text and icons", min: 3 },
  { fg: "ring", bg: "background", label: "Focus ring", min: 3 },
];

export type AuditRow = { fg: TokenRef; bg: string; label: string; ratio: number; min: number; pass: boolean; level: Level };

const colorOf = (t: ThemeDefinition, ref: TokenRef) =>
  ref === "gradient.foreground" ? t.gradient.foreground : ref === "gradient.stops" ? t.gradient.from : t.colors[ref];

export function auditTheme(theme: ThemeDefinition): AuditRow[] {
  return PAIRS.map((p) => {
    const fg = colorOf(theme, p.fg);
    const ratio =
      p.bg === "gradient.stops"
        ? Math.min(...[theme.gradient.from, theme.gradient.via, theme.gradient.to].map((stop) => contrastRatio(fg, stop)))
        : contrastRatio(fg, theme.colors[p.bg]);
    return { fg: p.fg, bg: p.bg, label: p.label, ratio, min: p.min, pass: ratio >= p.min, level: wcagLevel(ratio) };
  });
}

/** Fixes one failing pair by changing its foreground (or the gradient stops). */
export function fixPair(theme: ThemeDefinition, row: Pick<AuditRow, "fg" | "bg" | "min">): ThemeDefinition {
  if (row.bg === "gradient.stops") {
    const fg = theme.gradient.foreground;
    const g = theme.gradient;
    return { ...theme, gradient: { ...g, from: fixContrast(g.from, fg, row.min), via: fixContrast(g.via, fg, row.min), to: fixContrast(g.to, fg, row.min) } };
  }
  const key = row.fg as ColorKey;
  return { ...theme, colors: { ...theme.colors, [key]: fixContrast(theme.colors[key], theme.colors[row.bg as ColorKey], row.min) } };
}

export function fixTheme(theme: ThemeDefinition): ThemeDefinition {
  let out = theme;
  for (let pass = 0; pass < 6; pass++) {
    const failing = auditTheme(out).filter((r) => !r.pass);
    if (!failing.length) break;
    for (const row of failing) out = fixPair(out, row);
  }
  return out;
}

const STATUS: Pick<ThemeColors, "destructive" | "destructiveForeground" | "success" | "successForeground" | "warning" | "warningForeground" | "info" | "infoForeground"> = {
  destructive: themes.light.colors.destructive,
  destructiveForeground: themes.light.colors.destructiveForeground,
  success: themes.light.colors.success,
  successForeground: themes.light.colors.successForeground,
  warning: themes.light.colors.warning,
  warningForeground: themes.light.colors.warningForeground,
  info: themes.light.colors.info,
  infoForeground: themes.light.colors.infoForeground,
};

/** A whole theme from one brand color: tinted neutrals, a contrast-safe primary and a gradient around the brand's hue. */
export function themeFromBrand(brand: string, dark: boolean): ThemeDefinition {
  const { h, s } = hexToHsl(normalizeHex(brand) ?? "#6366f1");
  const sat = Math.round(s * 100);
  const n = (sp: number, l: number) => hsl(h, Math.min(sp, sat), l);
  const background = dark ? n(30, 6) : n(20, 99);
  const foreground = dark ? n(20, 95) : n(25, 9);
  const muted = dark ? n(25, 15) : n(30, 95);

  let primary = fixContrast(normalizeHex(brand) ?? "#6366f1", background, 3);
  const onLight = n(35, 8);
  const primaryForeground = contrastRatio("#ffffff", primary) >= contrastRatio(onLight, primary) ? "#ffffff" : onLight;
  primary = fixContrast(primary, primaryForeground, 4.5);

  const stop = (shift: number) => hsl(h + shift, Math.max(sat, 65), dark ? 70 : 45);
  const gradientForeground = dark ? n(35, 8) : "#ffffff";
  const theme: ThemeDefinition = {
    kind: "classic",
    dark,
    gradient: { from: stop(-35), via: stop(0), to: stop(40), foreground: gradientForeground },
    aurora: [hsl(h - 35, 85, dark ? 45 : 80), hsl(h + 40, 85, dark ? 45 : 82), hsl(h + 180, 70, dark ? 40 : 84)],
    colors: {
      ...STATUS,
      background,
      foreground,
      card: dark ? n(28, 9) : "#ffffff",
      cardForeground: foreground,
      primary,
      primaryForeground,
      secondary: muted,
      secondaryForeground: foreground,
      muted,
      mutedForeground: dark ? n(15, 68) : n(12, 40),
      accent: dark ? n(30, 18) : n(45, 93),
      accentForeground: foreground,
      border: dark ? n(20, 18) : n(20, 89),
      input: dark ? n(20, 24) : n(20, 89),
      ring: primary,
    },
  };
  return fixTheme(theme);
}

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function toCssVars(theme: ThemeDefinition): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(theme.colors)) vars[`--${kebab(key)}`] = value;
  vars["--gradient-from"] = theme.gradient.from;
  vars["--gradient-via"] = theme.gradient.via;
  vars["--gradient-to"] = theme.gradient.to;
  vars["--gradient-foreground"] = theme.gradient.foreground;
  theme.aurora.forEach((c, i) => (vars[`--aurora-${i + 1}`] = c));
  return vars;
}

export const themeSlug = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";

export function themeKey(name: string) {
  const words = name.trim().split(/[^A-Za-z0-9]+/).filter(Boolean);
  const key = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("") || "custom";
  return /^\d/.test(key) ? `theme${key}` : key;
}

export function toCss(name: string, theme: ThemeDefinition) {
  const lines = Object.entries(toCssVars(theme)).map(([k, v]) => `  ${k}: ${v};`);
  return `.nk-root[data-theme="${themeSlug(name)}"] {\n  color-scheme: ${theme.dark ? "dark" : "light"};\n${lines.join("\n")}\n}\n`;
}

export function toThemesTs(name: string, theme: ThemeDefinition) {
  const g = theme.gradient;
  const colors = Object.entries(theme.colors).map(([k, v]) => `      ${k}: "${v}",`);
  return [
    `  ${themeKey(name)}: {`,
    `    kind: "${theme.kind}",`,
    `    gradient: { from: "${g.from}", via: "${g.via}", to: "${g.to}", foreground: "${g.foreground}" },`,
    `    dark: ${theme.dark},`,
    `    aurora: [${theme.aurora.map((c) => `"${c}"`).join(", ")}],`,
    "    colors: {",
    ...colors,
    "    },",
    "  },",
    "",
  ].join("\n");
}

/** Reads a theme saved as JSON (from Share or the draft), or null if anything is missing or not a color. */
export function parseThemeJson(text: string): ThemeDefinition | null {
  try {
    const raw = JSON.parse(text) as Partial<ThemeDefinition>;
    const hex = (v: unknown) => (typeof v === "string" ? normalizeHex(v) : null);
    if ((raw.kind !== "classic" && raw.kind !== "gradient") || typeof raw.dark !== "boolean") return null;
    const g = raw.gradient;
    const stops = g ? [hex(g.from), hex(g.via), hex(g.to), hex(g.foreground)] : [];
    const aurora = Array.isArray(raw.aurora) ? raw.aurora.map(hex) : [];
    if (stops.length !== 4 || stops.some((s) => !s) || aurora.length !== 3 || aurora.some((s) => !s)) return null;
    const colors = {} as ThemeColors;
    for (const key of Object.keys(themes.light.colors) as ColorKey[]) {
      const value = hex(raw.colors?.[key]);
      if (!value) return null;
      colors[key] = value;
    }
    return {
      kind: raw.kind,
      gradient: { from: stops[0]!, via: stops[1]!, to: stops[2]!, foreground: stops[3]! },
      dark: raw.dark,
      aurora: aurora as [string, string, string],
      colors,
    };
  } catch {
    return null;
  }
}
