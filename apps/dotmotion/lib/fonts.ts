/**
 * Google Fonts for text shapes. A family is fetched from fonts.googleapis.com
 * the first time a layer (or a design-system animation) uses it, so the
 * catalogue costs nothing until a font is picked.
 *
 * No imports: the native-kit animation components bundle this file too.
 */

export type FontCategory = "sans" | "display" | "serif" | "script" | "mono" | "pixel";

export type GoogleFont = {
  family: string;
  category: FontCategory;
  /** Weights to request. Static fonts list what they have; variable fonts a spread of their range. */
  weights: number[];
};

export const FONT_CATEGORIES: { value: FontCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sans", label: "Sans" },
  { value: "display", label: "Display" },
  { value: "serif", label: "Serif" },
  { value: "script", label: "Script" },
  { value: "mono", label: "Mono" },
  { value: "pixel", label: "Pixel" },
];

const range = (from: number, to: number) => Array.from({ length: (to - from) / 100 + 1 }, (_, i) => from + i * 100);
const ALL = range(100, 900);
const ONE = [400];

export const GOOGLE_FONTS: GoogleFont[] = [
  /* Sans */
  { family: "Inter", category: "sans", weights: ALL },
  { family: "Roboto", category: "sans", weights: ALL },
  { family: "Montserrat", category: "sans", weights: ALL },
  { family: "Poppins", category: "sans", weights: ALL },
  { family: "Rubik", category: "sans", weights: range(300, 900) },
  { family: "Manrope", category: "sans", weights: range(200, 800) },
  { family: "Outfit", category: "sans", weights: ALL },
  { family: "Sora", category: "sans", weights: range(100, 800) },
  { family: "Plus Jakarta Sans", category: "sans", weights: range(200, 800) },
  { family: "DM Sans", category: "sans", weights: ALL },
  { family: "Work Sans", category: "sans", weights: ALL },
  { family: "Archivo", category: "sans", weights: ALL },
  { family: "Lexend", category: "sans", weights: ALL },
  { family: "Fredoka", category: "sans", weights: range(300, 700) },
  { family: "Nunito", category: "sans", weights: range(200, 900) },

  /* Display */
  { family: "Bebas Neue", category: "display", weights: ONE },
  { family: "Anton", category: "display", weights: ONE },
  { family: "Oswald", category: "display", weights: range(200, 700) },
  { family: "Archivo Black", category: "display", weights: ONE },
  { family: "Unbounded", category: "display", weights: range(200, 900) },
  { family: "Syne", category: "display", weights: range(400, 800) },
  { family: "Righteous", category: "display", weights: ONE },
  { family: "Russo One", category: "display", weights: ONE },
  { family: "Orbitron", category: "display", weights: range(400, 900) },
  { family: "Audiowide", category: "display", weights: ONE },
  { family: "Bungee", category: "display", weights: ONE },
  { family: "Black Ops One", category: "display", weights: ONE },
  { family: "Monoton", category: "display", weights: ONE },
  { family: "Rubik Mono One", category: "display", weights: ONE },
  { family: "Bangers", category: "display", weights: ONE },
  { family: "Luckiest Guy", category: "display", weights: ONE },
  { family: "Titan One", category: "display", weights: ONE },
  { family: "Bowlby One", category: "display", weights: ONE },

  /* Serif */
  { family: "Playfair Display", category: "serif", weights: range(400, 900) },
  { family: "DM Serif Display", category: "serif", weights: ONE },
  { family: "Abril Fatface", category: "serif", weights: ONE },
  { family: "Fraunces", category: "serif", weights: ALL },
  { family: "Cinzel", category: "serif", weights: range(400, 900) },
  { family: "Lora", category: "serif", weights: range(400, 700) },
  { family: "Merriweather", category: "serif", weights: [300, 400, 700, 900] },
  { family: "Libre Baskerville", category: "serif", weights: [400, 700] },
  { family: "Cormorant Garamond", category: "serif", weights: range(300, 700) },
  { family: "Instrument Serif", category: "serif", weights: ONE },
  { family: "Yeseva One", category: "serif", weights: ONE },

  /* Script & hand */
  { family: "Pacifico", category: "script", weights: ONE },
  { family: "Lobster", category: "script", weights: ONE },
  { family: "Dancing Script", category: "script", weights: range(400, 700) },
  { family: "Caveat", category: "script", weights: range(400, 700) },
  { family: "Great Vibes", category: "script", weights: ONE },
  { family: "Satisfy", category: "script", weights: ONE },
  { family: "Permanent Marker", category: "script", weights: ONE },
  { family: "Kaushan Script", category: "script", weights: ONE },
  { family: "Shadows Into Light", category: "script", weights: ONE },

  /* Mono */
  { family: "JetBrains Mono", category: "mono", weights: range(100, 800) },
  { family: "Fira Code", category: "mono", weights: range(300, 700) },
  { family: "IBM Plex Mono", category: "mono", weights: range(100, 700) },
  { family: "Roboto Mono", category: "mono", weights: range(100, 700) },
  { family: "Major Mono Display", category: "mono", weights: ONE },
  { family: "Syne Mono", category: "mono", weights: ONE },

  /* Pixel & dot */
  { family: "Press Start 2P", category: "pixel", weights: ONE },
  { family: "VT323", category: "pixel", weights: ONE },
  { family: "Silkscreen", category: "pixel", weights: [400, 700] },
  { family: "Pixelify Sans", category: "pixel", weights: range(400, 700) },
  { family: "DotGothic16", category: "pixel", weights: ONE },
  { family: "Tiny5", category: "pixel", weights: ONE },
  { family: "Jersey 10", category: "pixel", weights: ONE },
  { family: "Doto", category: "pixel", weights: ALL },
];

const FALLBACK: Record<FontCategory, string> = {
  sans: "sans-serif",
  display: "sans-serif",
  serif: "serif",
  script: "cursive",
  mono: "monospace",
  pixel: "monospace",
};

const byFamily = new Map(GOOGLE_FONTS.map((f) => [f.family.toLowerCase(), f]));

/** The Google font with this family name, if it's in the catalogue. */
export const findGoogleFont = (family: string) => byFamily.get(family.trim().toLowerCase());

/** CSS font-family value stored on a text source, e.g. `"Bebas Neue", sans-serif`. */
export const fontValue = (f: GoogleFont) => `"${f.family}", ${FALLBACK[f.category]}`;

/** The Google font a stored font value names (its first family), if any. */
export function googleFontOf(value: string): GoogleFont | undefined {
  const first = value.split(",")[0]?.trim().replace(/^["']|["']$/g, "") ?? "";
  return findGoogleFont(first);
}

/** css2 stylesheet URL. With `text`, only those letters are sent (for previews). */
export function googleFontsUrl(f: GoogleFont, text?: string) {
  const family = f.family.replace(/ /g, "+");
  const axis = f.weights.length === 1 && f.weights[0] === 400 ? "" : `:wght@${f.weights.join(";")}`;
  return `https://fonts.googleapis.com/css2?family=${family}${axis}&display=swap${text ? `&text=${encodeURIComponent(text)}` : ""}`;
}

const linked = new Set<string>();
const loading = new Map<string, Promise<boolean>>();
const listeners = new Set<() => void>();
let version = 0;

function addStylesheet(href: string) {
  if (linked.has(href) || typeof document === "undefined") return;
  linked.add(href);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
}

/**
 * Loads a Google font (at this weight) for canvas drawing. Resolves true once
 * it can be drawn; false without a DOM, offline, or for unknown families.
 * Safe to call on every frame: repeat calls share one request.
 */
export function loadGoogleFont(value: string, weight = 400): Promise<boolean> {
  const f = googleFontOf(value);
  if (!f || typeof document === "undefined" || !document.fonts) return Promise.resolve(false);
  const w = f.weights.reduce((best, x) => (Math.abs(x - weight) < Math.abs(best - weight) ? x : best), f.weights[0]);
  const key = `${f.family}@${w}`;
  let p = loading.get(key);
  if (!p) {
    addStylesheet(googleFontsUrl(f));
    const spec = `${w} 48px "${f.family}"`;
    p = (async () => {
      // The stylesheet has to arrive before document.fonts knows the face.
      for (let i = 0; i < 40; i++) {
        try {
          const faces = await document.fonts.load(spec);
          if (faces.length) return true;
        } catch {
          return false;
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      return false;
    })().then((ok) => {
      if (ok) {
        version++;
        listeners.forEach((l) => l());
      }
      return ok;
    });
    loading.set(key, p);
  }
  return p;
}

/** Family name a picker shows a font's name in (see previewGoogleFont). */
export const previewFamily = (f: GoogleFont) => `"Preview ${f.family}", ${FALLBACK[f.category]}`;

const previewed = new Set<string>();

/**
 * Loads just the letters of a font's name, for showing it in a picker. The
 * subset is registered under its own name ("Preview Inter"), so it can never
 * stand in for the full font that the canvas draws with.
 */
export function previewGoogleFont(f: GoogleFont) {
  if (previewed.has(f.family) || typeof document === "undefined") return;
  previewed.add(f.family);
  fetch(googleFontsUrl(f, f.family))
    .then((r) => (r.ok ? r.text() : ""))
    .then((css) => {
      if (!css) return;
      const style = document.createElement("style");
      style.textContent = css.replace(/font-family:\s*['"]?([^;'"]+)['"]?;/g, (_, name) => `font-family: "Preview ${name}";`);
      document.head.appendChild(style);
    })
    .catch(() => previewed.delete(f.family));
}

/** Changes each time a Google font finishes loading, so drawings can redo their letters. */
export const fontsVersion = () => version;
export function onFontsLoaded(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
