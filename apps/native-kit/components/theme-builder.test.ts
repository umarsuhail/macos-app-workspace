import assert from "node:assert/strict";
import { test } from "node:test";
import { themes } from "../kit/themes";
import {
  auditTheme, contrastRatio, fixContrast, fixTheme, normalizeHex, parseThemeJson, themeFromBrand, toCss, toCssVars, toThemesTs, wcagLevel,
} from "./theme-builder";

test("contrastRatio and wcagLevel follow WCAG 2.2", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
  assert.equal(contrastRatio("#fff", "#fff"), 1);
  assert.equal(Math.round(contrastRatio("#767676", "#ffffff") * 100) / 100, 4.54);
  assert.equal(wcagLevel(7.1), "AAA");
  assert.equal(wcagLevel(4.6), "AA");
  assert.equal(wcagLevel(3.2), "Large text only");
  assert.equal(wcagLevel(2), "Fails");
  assert.equal(normalizeHex("ABC"), "#aabbcc");
  assert.equal(normalizeHex("#12345g"), null);
});

test("fixContrast changes only lightness, just enough to pass", () => {
  const fixed = fixContrast("#8888ff", "#ffffff", 4.5);
  assert.ok(contrastRatio(fixed, "#ffffff") >= 4.5);
  assert.ok(contrastRatio(fixed, "#ffffff") < 5.2, "it shouldn't overshoot to black");
  assert.equal(fixContrast("#000000", "#ffffff", 4.5), "#000000");
  // On a dark background it lightens.
  assert.ok(contrastRatio(fixContrast("#444466", "#0b0816", 4.5), "#0b0816") >= 4.5);
});

test("auditTheme checks every text pair, and the built-in light theme passes AA for body text", () => {
  const rows = auditTheme(themes.light);
  const body = rows.find((r) => r.fg === "foreground" && r.bg === "background");
  assert.ok(body && body.ratio > 15 && body.pass);
  assert.ok(rows.some((r) => r.fg === "gradient.foreground"));
  assert.ok(rows.length >= 12);
});

test("themeFromBrand builds a complete theme that passes its own audit", () => {
  for (const [brand, dark] of [["#2563eb", false], ["#f59e0b", false], ["#22c55e", true], ["#e11d48", true]] as const) {
    const theme = themeFromBrand(brand, dark);
    assert.equal(theme.dark, dark);
    assert.equal(Object.keys(theme.colors).length, Object.keys(themes.light.colors).length);
    const failing = auditTheme(theme).filter((r) => !r.pass);
    assert.deepEqual(failing.map((r) => `${r.fg} on ${r.bg}: ${r.ratio.toFixed(2)}`), [], `${brand} ${dark ? "dark" : "light"}`);
  }
});

test("fixTheme repairs every failing pair", () => {
  const broken = { ...themes.light, colors: { ...themes.light.colors, mutedForeground: "#d4d4d8", primaryForeground: "#333333" } };
  assert.ok(auditTheme(broken).some((r) => !r.pass));
  assert.deepEqual(auditTheme(fixTheme(broken)).filter((r) => !r.pass), []);
});

test("exports: CSS variables, a CSS block and a themes.ts entry", () => {
  const vars = toCssVars(themes.light);
  assert.equal(vars["--primary-foreground"], "#fafafa");
  assert.equal(vars["--gradient-from"], "#4f46e5");
  assert.equal(vars["--aurora-3"], "#67e8f9");
  const css = toCss("ocean", themes.light);
  assert.match(css, /^\.nk-root\[data-theme="ocean"\] \{\n {2}color-scheme: light;\n/);
  assert.match(css, / {2}--muted-foreground: #66666f;\n/);
  const ts = toThemesTs("my ocean", themes.light);
  assert.match(ts, /^ {2}myOcean: \{\n {4}kind: "classic",\n/);
  assert.match(ts, /cardForeground: "#09090b",/);
  assert.deepEqual(parseThemeJson(JSON.stringify(themes.dark)), themes.dark);
  assert.equal(parseThemeJson('{"colors":{}}'), null);
});
