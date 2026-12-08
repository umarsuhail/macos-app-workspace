"use client";

import { useEffect, useState, type RefObject } from "react";
import { Check } from "lucide-react";
import { PopupMenu } from "./desktop-menu";

const THEME_KEY = "usos-theme";

// A theme with an image replaces the animated background and tints the desktop to
// match (see themes.css). Without one, the original cinematic look is left untouched.
export type Theme = { id: string; name: string; image?: string };

const themes: Theme[] = [
  { id: "cinematic", name: "Cinematic" },
  { id: "contour", name: "Contour", image: "/images.jpg" },
  { id: "city-lights", name: "City Lights", image: "/top.avif" },
  { id: "milky-way", name: "Milky Way", image: "/down.avif" },
];

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return themes.find(theme => theme.id === saved) ?? themes[0];
  } catch { return themes[0]; }
}

export function useTheme() {
  const [theme, setTheme] = useState(themes[0]);
  useEffect(() => {
    const restore = () => setTheme(loadTheme());
    restore();
  }, []);
  function chooseTheme(next: Theme) {
    setTheme(next);
    try { localStorage.setItem(THEME_KEY, next.id); } catch { /* The theme still applies for this session. */ }
  }
  return { theme, chooseTheme };
}

type ThemeMenuProps = {
  x: number;
  y: number;
  still: boolean;
  current: Theme;
  trigger: RefObject<HTMLElement | null>;
  onChoose: (theme: Theme) => void;
  onDismiss: () => void;
};

export function ThemeMenu({ x, y, still, current, trigger, onChoose, onDismiss }: ThemeMenuProps) {
  return (
    <PopupMenu x={x} y={y} still={still} label="Window" trigger={trigger} onDismiss={onDismiss}>
      <div role="group" aria-label="Theme">
        <div className="context-menu-label" aria-hidden="true">Theme</div>
        {themes.map(theme => (
          <button key={theme.id} className="theme-option" role="menuitemradio" aria-checked={theme.id === current.id} onClick={() => { onDismiss(); onChoose(theme); }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- plain thumbnail of a file in /public */}
            <span className="theme-swatch">{theme.image && <img src={theme.image} alt="" draggable={false} />}</span>
            <span className="theme-name">{theme.name}</span>
            {theme.id === current.id && <Check size={14} />}
          </button>
        ))}
      </div>
    </PopupMenu>
  );
}
