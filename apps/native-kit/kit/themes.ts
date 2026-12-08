/**
 * Theme palettes — like DaisyUI themes.
 * Every theme defines the same color tokens. Components use them as
 * Tailwind classes (bg-primary, text-muted-foreground, border-border …),
 * so switching the theme restyles the whole app instantly.
 *
 * Add your own: copy a block, rename it, change the hex values.
 */

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  info: string;
  infoForeground: string;
  border: string;
  input: string;
  ring: string;
};

export type ThemeDefinition = {
  /** Dark themes get light status-bar icons and darker glass. */
  dark: boolean;
  /** Three colors for the <Aurora> background that glass blurs. */
  aurora: [string, string, string];
  colors: ThemeColors;
};

const status = {
  destructive: "#dc2626",
  destructiveForeground: "#ffffff",
  success: "#15803d",
  successForeground: "#ffffff",
  warning: "#f59e0b",
  warningForeground: "#1c1917",
  info: "#0369a1",
  infoForeground: "#ffffff",
};

export const themes = {
  light: {
    dark: false,
    aurora: ["#a5b4fc", "#f9a8d4", "#67e8f9"],
    colors: {
      ...status,
      background: "#ffffff",
      foreground: "#09090b",
      card: "#ffffff",
      cardForeground: "#09090b",
      primary: "#18181b",
      primaryForeground: "#fafafa",
      secondary: "#f4f4f5",
      secondaryForeground: "#18181b",
      muted: "#f4f4f5",
      mutedForeground: "#66666f",
      accent: "#f4f4f5",
      accentForeground: "#18181b",
      border: "#e4e4e7",
      input: "#e4e4e7",
      ring: "#18181b",
    },
  },
  dark: {
    dark: true,
    aurora: ["#6366f1", "#db2777", "#0891b2"],
    colors: {
      ...status,
      background: "#09090b",
      foreground: "#fafafa",
      card: "#111113",
      cardForeground: "#fafafa",
      primary: "#fafafa",
      primaryForeground: "#18181b",
      secondary: "#27272a",
      secondaryForeground: "#fafafa",
      muted: "#27272a",
      mutedForeground: "#a1a1aa",
      accent: "#27272a",
      accentForeground: "#fafafa",
      border: "#27272a",
      input: "#3f3f46",
      ring: "#d4d4d8",
    },
  },
  ocean: {
    dark: false,
    aurora: ["#60a5fa", "#22d3ee", "#a78bfa"],
    colors: {
      ...status,
      background: "#f8fafc",
      foreground: "#0f172a",
      card: "#ffffff",
      cardForeground: "#0f172a",
      primary: "#2563eb",
      primaryForeground: "#ffffff",
      secondary: "#e0f2fe",
      secondaryForeground: "#075985",
      muted: "#f1f5f9",
      mutedForeground: "#526075",
      accent: "#dbeafe",
      accentForeground: "#1e3a8a",
      border: "#e2e8f0",
      input: "#cbd5e1",
      ring: "#2563eb",
    },
  },
  midnight: {
    dark: true,
    aurora: ["#0ea5e9", "#6366f1", "#14b8a6"],
    colors: {
      ...status,
      background: "#0b1120",
      foreground: "#e2e8f0",
      card: "#111827",
      cardForeground: "#e2e8f0",
      primary: "#38bdf8",
      primaryForeground: "#0b1120",
      secondary: "#1e293b",
      secondaryForeground: "#e2e8f0",
      muted: "#1e293b",
      mutedForeground: "#94a3b8",
      accent: "#1e3a5f",
      accentForeground: "#e0f2fe",
      border: "#1f2a3d",
      input: "#334155",
      ring: "#38bdf8",
    },
  },
  rose: {
    dark: false,
    aurora: ["#fb7185", "#f0abfc", "#fdba74"],
    colors: {
      ...status,
      background: "#fff7f9",
      foreground: "#3b0a1a",
      card: "#ffffff",
      cardForeground: "#3b0a1a",
      primary: "#e11d48",
      primaryForeground: "#ffffff",
      secondary: "#ffe4e6",
      secondaryForeground: "#9f1239",
      muted: "#fdf2f4",
      mutedForeground: "#8f5a68",
      accent: "#fce7f3",
      accentForeground: "#9d174d",
      border: "#fbcfe8",
      input: "#f9a8d4",
      ring: "#e11d48",
    },
  },
  forest: {
    dark: true,
    aurora: ["#22c55e", "#14b8a6", "#a3e635"],
    colors: {
      ...status,
      background: "#0f1a14",
      foreground: "#e7f5ec",
      card: "#14231a",
      cardForeground: "#e7f5ec",
      primary: "#22c55e",
      primaryForeground: "#052e16",
      secondary: "#1c3324",
      secondaryForeground: "#d1fae5",
      muted: "#1a2b20",
      mutedForeground: "#8fb39c",
      accent: "#234231",
      accentForeground: "#d1fae5",
      border: "#22382a",
      input: "#2f4a38",
      ring: "#22c55e",
    },
  },
  sunset: {
    dark: false,
    aurora: ["#fb923c", "#f472b6", "#facc15"],
    colors: {
      ...status,
      background: "#fffbf5",
      foreground: "#431407",
      card: "#ffffff",
      cardForeground: "#431407",
      primary: "#c2410c",
      primaryForeground: "#ffffff",
      secondary: "#fde68a",
      secondaryForeground: "#78350f",
      muted: "#fef3e2",
      mutedForeground: "#8a5a3c",
      accent: "#fed7aa",
      accentForeground: "#7c2d12",
      border: "#fde3c7",
      input: "#fbcfa0",
      ring: "#c2410c",
    },
  },
  neon: {
    dark: true,
    aurora: ["#e879f9", "#22d3ee", "#8b5cf6"],
    colors: {
      ...status,
      background: "#12071f",
      foreground: "#f5e8ff",
      card: "#1b0d2e",
      cardForeground: "#f5e8ff",
      primary: "#e879f9",
      primaryForeground: "#2e0a3a",
      secondary: "#2a1546",
      secondaryForeground: "#f5e8ff",
      muted: "#221238",
      mutedForeground: "#b79ccf",
      accent: "#22d3ee",
      accentForeground: "#082f36",
      border: "#33204d",
      input: "#4a2f6b",
      ring: "#e879f9",
    },
  },
} satisfies Record<string, ThemeDefinition>;

export type ThemeName = keyof typeof themes;
export const themeNames = Object.keys(themes) as ThemeName[];

/* ------------------------------------------------------------------ */
/* Materials — how surfaces (cards, dialogs, inputs…) are rendered.    */
/* Switch at runtime like themes: setMaterial("glass").                */
/* ------------------------------------------------------------------ */

export const materials = ["solid", "glass", "frosted"] as const;
export type Material = (typeof materials)[number];

/** Glass look per light/dark theme. Alphas are how much of the card color shows through. */
export const glass = {
  light: {
    alpha: { glass: 0.55, frosted: 0.78 },
    blur: { glass: 16, frosted: 28 },
    border: "rgba(255,255,255,0.6)",
    highlight: "rgba(255,255,255,0.8)",
    shadow: "rgba(15,23,42,0.12)",
  },
  dark: {
    alpha: { glass: 0.42, frosted: 0.66 },
    blur: { glass: 18, frosted: 30 },
    border: "rgba(255,255,255,0.12)",
    highlight: "rgba(255,255,255,0.14)",
    shadow: "rgba(0,0,0,0.4)",
  },
} as const;

/** "#2563eb" + 0.5 → "rgba(37,99,235,0.5)" */
export function withAlpha(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
