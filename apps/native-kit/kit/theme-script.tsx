/**
 * Put <ThemeScript /> inside <head> in app/layout.tsx (and add
 * suppressHydrationWarning to <html>). It applies the saved theme and
 * material before the page paints, so there's no flash.
 * Works as a Server Component. Use the same props as <ThemeProvider>.
 */
import type { Material, ThemeName } from "./themes";

export type ThemeScriptProps = {
  storageKey?: string;
  defaultTheme?: ThemeName | "system";
  defaultMaterial?: Material;
  lightTheme?: ThemeName;
  darkTheme?: ThemeName;
};

export function ThemeScript({
  storageKey = "nk-theme",
  defaultTheme = "system",
  defaultMaterial = "solid",
  lightTheme = "light",
  darkTheme = "dark",
}: ThemeScriptProps) {
  const j = JSON.stringify;
  const code =
    `(function(){var d=document.documentElement;try{var s=localStorage.getItem(${j(storageKey)})||${j(defaultTheme)};` +
    `if(s==="system"){s=matchMedia("(prefers-color-scheme: dark)").matches?${j(darkTheme)}:${j(lightTheme)}}` +
    `d.setAttribute("data-theme",s);` +
    `d.setAttribute("data-material",localStorage.getItem(${j(storageKey + "-material")})||${j(defaultMaterial)})` +
    `}catch(e){d.setAttribute("data-material",${j(defaultMaterial)})}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
