/**
 * Theme palettes — like DaisyUI themes.
 * Every theme defines the same color tokens. Components use them as
 * Tailwind classes (bg-primary, text-muted-foreground, border-border …),
 * so switching the theme restyles the whole app instantly.
 *
 * Every theme also has a signature gradient (bg-gradient, text-gradient,
 * border-gradient, glow…). Classic themes use it as an accent; gradient
 * themes are built around it.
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

/**
 * Three stops and the text color that reads on them.
 * Light themes use deep stops with white text; dark themes use luminous stops
 * with dark text, so gradient text also reads on the theme's background.
 */
export type ThemeGradient = {
  from: string;
  via: string;
  to: string;
  /** Text and icons on top of the gradient. */
  foreground: string;
};

export type ThemeDefinition = {
  /** "classic" themes are flat; "gradient" themes are designed around their gradient. */
  kind: "classic" | "gradient";
  /** Dark themes get light status-bar icons and darker glass. */
  dark: boolean;
  gradient: ThemeGradient;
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
    kind: "classic",
    gradient: { from: "#4f46e5", via: "#9333ea", to: "#db2777", foreground: "#ffffff" },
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
    kind: "classic",
    gradient: { from: "#60a5fa", via: "#a78bfa", to: "#f472b6", foreground: "#0b0b14" },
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
    kind: "classic",
    gradient: { from: "#1d4ed8", via: "#0369a1", to: "#0f766e", foreground: "#ffffff" },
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
    kind: "classic",
    gradient: { from: "#2dd4bf", via: "#38bdf8", to: "#818cf8", foreground: "#04111f" },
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
    kind: "classic",
    gradient: { from: "#e11d48", via: "#c026d3", to: "#7c3aed", foreground: "#ffffff" },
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
    kind: "classic",
    gradient: { from: "#a3e635", via: "#4ade80", to: "#2dd4bf", foreground: "#052e16" },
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
    kind: "classic",
    gradient: { from: "#b45309", via: "#c2410c", to: "#be185d", foreground: "#ffffff" },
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
    kind: "classic",
    gradient: { from: "#e879f9", via: "#a78bfa", to: "#22d3ee", foreground: "#12071f" },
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

  /* ---------- Gradient themes ---------- */
  lagoon: {
    kind: "gradient",
    gradient: { from: "#0f766e", via: "#0369a1", to: "#4338ca", foreground: "#ffffff" },
    dark: false,
    aurora: ["#5eead4", "#7dd3fc", "#c4b5fd"],
    colors: {
      ...status,
      background: "#f5fbfa",
      foreground: "#0b2b29",
      card: "#ffffff",
      cardForeground: "#0b2b29",
      primary: "#0f766e",
      primaryForeground: "#ffffff",
      secondary: "#d5f5ef",
      secondaryForeground: "#115e59",
      muted: "#ecf5f3",
      mutedForeground: "#4a6461",
      accent: "#e0f2fe",
      accentForeground: "#0c4a6e",
      border: "#d6e9e6",
      input: "#bcd9d4",
      ring: "#0f766e",
    },
  },
  dawn: {
    kind: "gradient",
    gradient: { from: "#7e22ce", via: "#db2777", to: "#c2410c", foreground: "#ffffff" },
    dark: false,
    aurora: ["#f9a8d4", "#fdba74", "#c4b5fd"],
    colors: {
      ...status,
      background: "#fffaf7",
      foreground: "#2b1220",
      card: "#ffffff",
      cardForeground: "#2b1220",
      primary: "#be185d",
      primaryForeground: "#ffffff",
      secondary: "#fde5ee",
      secondaryForeground: "#9d174d",
      muted: "#fbf1ef",
      mutedForeground: "#7a5361",
      accent: "#ffedd5",
      accentForeground: "#9a3412",
      border: "#f6dfe2",
      input: "#efc6cf",
      ring: "#be185d",
    },
  },
  iris: {
    kind: "gradient",
    gradient: { from: "#4f46e5", via: "#7c3aed", to: "#c026d3", foreground: "#ffffff" },
    dark: false,
    aurora: ["#a5b4fc", "#d8b4fe", "#f9a8d4"],
    colors: {
      ...status,
      background: "#faf9ff",
      foreground: "#1e1b4b",
      card: "#ffffff",
      cardForeground: "#1e1b4b",
      primary: "#6d28d9",
      primaryForeground: "#ffffff",
      secondary: "#ede9fe",
      secondaryForeground: "#5b21b6",
      muted: "#f3f1fd",
      mutedForeground: "#5c5885",
      accent: "#e0e7ff",
      accentForeground: "#3730a3",
      border: "#e4e1fa",
      input: "#cfc9f3",
      ring: "#6d28d9",
    },
  },
  copper: {
    kind: "gradient",
    gradient: { from: "#a16207", via: "#b45309", to: "#9f1239", foreground: "#ffffff" },
    dark: false,
    aurora: ["#fcd34d", "#fdba74", "#fda4af"],
    colors: {
      ...status,
      background: "#fcfaf6",
      foreground: "#2a2118",
      card: "#ffffff",
      cardForeground: "#2a2118",
      primary: "#b45309",
      primaryForeground: "#ffffff",
      secondary: "#f6ead7",
      secondaryForeground: "#7c4a12",
      muted: "#f4efe6",
      mutedForeground: "#6b5d4c",
      accent: "#fbe9d7",
      accentForeground: "#7c2d12",
      border: "#ece3d4",
      input: "#dccdb6",
      ring: "#b45309",
    },
  },
  nebula: {
    kind: "gradient",
    gradient: { from: "#818cf8", via: "#c084fc", to: "#f472b6", foreground: "#0f0a1f" },
    dark: true,
    aurora: ["#7c3aed", "#db2777", "#2563eb"],
    colors: {
      ...status,
      background: "#0b0816",
      foreground: "#ece8ff",
      card: "#120e22",
      cardForeground: "#ece8ff",
      primary: "#a78bfa",
      primaryForeground: "#160b33",
      secondary: "#1f1838",
      secondaryForeground: "#ece8ff",
      muted: "#1a1530",
      mutedForeground: "#a59cc8",
      accent: "#2a2050",
      accentForeground: "#e9e3ff",
      border: "#261e44",
      input: "#352b5c",
      ring: "#a78bfa",
    },
  },
  borealis: {
    kind: "gradient",
    gradient: { from: "#34d399", via: "#22d3ee", to: "#818cf8", foreground: "#031b16" },
    dark: true,
    aurora: ["#10b981", "#06b6d4", "#6366f1"],
    colors: {
      ...status,
      background: "#06110f",
      foreground: "#e3fbf3",
      card: "#0b1a17",
      cardForeground: "#e3fbf3",
      primary: "#34d399",
      primaryForeground: "#022c22",
      secondary: "#12261f",
      secondaryForeground: "#d1fae5",
      muted: "#0f211c",
      mutedForeground: "#86b3a5",
      accent: "#123236",
      accentForeground: "#ccfbf1",
      border: "#17302a",
      input: "#224238",
      ring: "#34d399",
    },
  },
  ember: {
    kind: "gradient",
    gradient: { from: "#fcd34d", via: "#fb923c", to: "#fb7185", foreground: "#2a0a04" },
    dark: true,
    aurora: ["#f97316", "#e11d48", "#f59e0b"],
    colors: {
      ...status,
      background: "#100a08",
      foreground: "#fdeee6",
      card: "#1a110d",
      cardForeground: "#fdeee6",
      primary: "#fb923c",
      primaryForeground: "#2a0f04",
      secondary: "#2a1a13",
      secondaryForeground: "#fdeee6",
      muted: "#22160f",
      mutedForeground: "#c19a86",
      accent: "#3a1d14",
      accentForeground: "#fed7aa",
      border: "#2e1d15",
      input: "#44291d",
      ring: "#fb923c",
    },
  },
  obsidian: {
    kind: "gradient",
    gradient: { from: "#fafafa", via: "#a1a1aa", to: "#e4e4e7", foreground: "#09090b" },
    dark: true,
    aurora: ["#52525b", "#a1a1aa", "#3f3f46"],
    colors: {
      ...status,
      background: "#050505",
      foreground: "#f4f4f5",
      card: "#0e0e10",
      cardForeground: "#f4f4f5",
      primary: "#f4f4f5",
      primaryForeground: "#0a0a0a",
      secondary: "#1c1c1f",
      secondaryForeground: "#f4f4f5",
      muted: "#18181b",
      mutedForeground: "#a1a1aa",
      accent: "#232327",
      accentForeground: "#fafafa",
      border: "#232326",
      input: "#34343a",
      ring: "#d4d4d8",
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
