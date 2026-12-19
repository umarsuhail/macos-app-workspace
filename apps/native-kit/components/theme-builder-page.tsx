"use client";
import { Check, RotateCcw, Sparkles, TriangleAlert, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "../kit/alert";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../kit/card";
import { Input } from "../kit/input";
import { Label } from "../kit/label";
import { Progress } from "../kit/progress";
import { Select } from "../kit/select";
import { Switch } from "../kit/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../kit/tabs";
import { themes, type ThemeColors, type ThemeDefinition, type ThemeName } from "../kit/themes";
import { cn } from "../kit/utils";
import { CodeBlock, CopyButton } from "./code";
import { SectionHead } from "./overview";
import {
  auditTheme, fixPair, fixTheme, normalizeHex, parseThemeJson, themeFromBrand, toCss, toCssVars, toThemesTs, type AuditRow,
} from "./theme-builder";

const STORAGE_KEY = "nk-theme-builder-v1";
type Draft = { name: string; theme: ThemeDefinition };
type ColorKey = keyof ThemeColors;

const GROUPS: { title: string; keys: ColorKey[] }[] = [
  { title: "Surfaces", keys: ["background", "foreground", "card", "cardForeground", "border", "input"] },
  { title: "Brand", keys: ["primary", "primaryForeground", "ring", "secondary", "secondaryForeground", "accent", "accentForeground"] },
  { title: "Muted", keys: ["muted", "mutedForeground"] },
  { title: "Status", keys: ["destructive", "destructiveForeground", "success", "successForeground", "warning", "warningForeground", "info", "infoForeground"] },
];

const label = (key: string) => key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const tokenLabel = (ref: string) => (ref === "gradient.foreground" ? "Gradient text" : ref === "gradient.stops" ? "gradient" : label(ref).toLowerCase());

function ColorField({ name, value, onChange }: { name: string; value: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  // Follows outside changes (a fix, a new base theme) unless the field is being typed in.
  if (shown !== value) {
    setShown(value);
    setText(value);
  }
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="color"
        aria-label={`${name} color`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="size-8 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
      />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <Input
        size="sm"
        aria-label={`${name} hex`}
        className="w-24 font-mono text-xs"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const hex = normalizeHex(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => setText(value)}
      />
    </label>
  );
}

function ContrastRow({ row, onFix }: { row: AuditRow; onFix: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2 text-sm">
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", row.pass ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground")}>
        {row.pass ? <Check className="size-3" /> : <TriangleAlert className="size-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{row.label}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {tokenLabel(row.fg)} on {tokenLabel(row.bg)} · needs {row.min}:1
        </span>
      </span>
      <span className="font-mono text-xs tabular-nums">{row.ratio.toFixed(2)}:1</span>
      <Badge variant={row.pass ? "soft" : "outline"} size="sm">{row.level}</Badge>
      {!row.pass ? (
        <Button size="sm" variant="outline" onClick={onFix}>
          Fix
        </Button>
      ) : null}
    </li>
  );
}

function Preview({ theme }: { theme: ThemeDefinition }) {
  const style = { ...toCssVars(theme), colorScheme: theme.dark ? "dark" : "light" } as React.CSSProperties;
  return (
    <div className="nk-root overflow-hidden rounded-2xl border border-border" data-theme={theme.dark ? "dark" : "light"} data-material="solid" style={style}>
      <div className="relative isolate grid gap-4 bg-background p-5 text-foreground">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-mesh" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-gradient text-xs font-semibold uppercase tracking-widest">Preview</div>
            <div className="text-2xl font-semibold tracking-tight">Quarterly report</div>
          </div>
          <Badge variant="shine">Pro</Badge>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Up 12% from last quarter, with secondary text in muted.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Progress value={68} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm">Primary</Button>
              <Button size="sm" variant="secondary">Secondary</Button>
              <Button size="sm" variant="outline">Outline</Button>
              <Button size="sm" variant="soft">Soft</Button>
              <Button size="sm" variant="gradient">Gradient</Button>
              <Button size="sm" variant="ghost">Ghost</Button>
            </div>
            <Input placeholder="Search invoices" aria-label="Sample field" />
          </CardContent>
        </Card>
        <div className="grid gap-2 @xl:grid-cols-2">
          <Alert variant="success" title="Payment received" description="Status colors read on the background." />
          <Alert variant="destructive" title="Card declined" description="Try another card." />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="accent">Accent</Badge>
          <Badge variant="outline">Outline</Badge>
          <span className="inline-flex h-6 items-center rounded-md bg-warning px-2 text-xs font-medium text-warning-foreground">Warning</span>
          <span className="inline-flex h-6 items-center rounded-md bg-info px-2 text-xs font-medium text-info-foreground">Info</span>
        </div>
      </div>
    </div>
  );
}

const baseOptions = (Object.keys(themes) as ThemeName[]).map((n) => ({ value: n, label: n[0].toUpperCase() + n.slice(1), description: themes[n].dark ? "Dark" : "Light" }));

export function ThemeBuilderPage() {
  const [draft, setDraft] = useState<Draft>({ name: "My theme", theme: themes.nebula });
  const [base, setBase] = useState<string>("nebula");
  const [brand, setBrand] = useState("#6366f1");
  const [brandDark, setBrandDark] = useState(true);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const restored = useRef(false);
  const theme = draft.theme;
  const audit = useMemo(() => auditTheme(theme), [theme]);
  const failing = audit.filter((r) => !r.pass).length;

  // The draft is kept in this browser, so the work survives closing the window.
  useEffect(() => {
    let saved: Draft | null = null;
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { name?: string; theme?: unknown } | null;
      const parsed = raw?.theme ? parseThemeJson(JSON.stringify(raw.theme)) : null;
      if (parsed) saved = { name: typeof raw?.name === "string" ? raw.name : "My theme", theme: parsed };
    } catch {
      // No saved draft.
    }
    restored.current = true;
    if (!saved) return;
    const t = setTimeout(() => setDraft(saved), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Storage is blocked; the draft lasts until the window closes.
    }
  }, [draft]);

  const setTheme = (next: ThemeDefinition) => setDraft((d) => ({ ...d, theme: next }));
  const setColor = (key: ColorKey, hex: string) => setTheme({ ...theme, colors: { ...theme.colors, [key]: hex } });
  const setGradient = (key: keyof ThemeDefinition["gradient"], hex: string) => setTheme({ ...theme, gradient: { ...theme.gradient, [key]: hex } });
  const setAurora = (i: number, hex: string) => setTheme({ ...theme, aurora: theme.aurora.map((c, j) => (j === i ? hex : c)) as [string, string, string] });
  const json = JSON.stringify(theme, null, 2);

  return (
    <div>
      <SectionHead
        eyebrow="Theming"
        title="Theme builder"
        text="Start from a theme or from one brand color, adjust any token, and see it on real components. Every text pair is checked against WCAG contrast as you go, and anything that fails can be fixed in one click."
      />

      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Wand2 className="size-4" /> Start</CardTitle>
              <CardDescription>Copy a built-in theme, or build a full theme around one color.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="grid min-w-40 flex-1 gap-1.5">
                  <Label>From a theme</Label>
                  <Select aria-label="Base theme" options={baseOptions} value={base} onValueChange={setBase} />
                </div>
                <Button variant="outline" onClick={() => setTheme(themes[base as ThemeName])}>
                  <RotateCcw /> Use
                </Button>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="grid gap-1.5">
                  <Label>From one color</Label>
                  <div className="flex items-center gap-2">
                    <input type="color" aria-label="Brand color" value={brand} onChange={(e) => setBrand(e.target.value)} className="size-10 cursor-pointer rounded-md border border-border bg-transparent p-0.5" />
                    <Input aria-label="Brand color hex" className="w-28 font-mono" value={brand} onChange={(e) => setBrand(normalizeHex(e.target.value) ?? e.target.value)} />
                  </div>
                </div>
                <label className="flex h-10 items-center gap-2 text-sm">
                  <Switch checked={brandDark} onCheckedChange={setBrandDark} aria-label="Dark theme" /> Dark
                </label>
                <Button variant="gradient" disabled={!normalizeHex(brand)} onClick={() => setTheme(themeFromBrand(brand, brandDark))}>
                  <Sparkles /> Generate
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid min-w-40 flex-1 gap-1.5">
                  <Label htmlFor="theme-name">Name</Label>
                  <Input id="theme-name" value={draft.name} maxLength={40} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
                </div>
                <label className="flex items-center gap-2 pt-5 text-sm">
                  <Switch checked={theme.dark} onCheckedChange={(dark) => setTheme({ ...theme, dark })} aria-label="Dark theme flag" /> Dark
                </label>
                <label className="flex items-center gap-2 pt-5 text-sm">
                  <Switch checked={theme.kind === "gradient"} onCheckedChange={(on) => setTheme({ ...theme, kind: on ? "gradient" : "classic" })} aria-label="Gradient theme" /> Gradient theme
                </label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contrast</CardTitle>
              <CardDescription>
                {failing ? `${failing} of ${audit.length} pairs fall short of WCAG AA.` : `All ${audit.length} pairs meet WCAG AA.`} Fixes change only lightness, just enough to pass.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {failing ? (
                <Button size="sm" className="mb-2" onClick={() => setTheme(fixTheme(theme))}>
                  <Wand2 /> Fix all {failing}
                </Button>
              ) : null}
              <ul className="divide-y divide-border">
                {audit.map((row) => (
                  <ContrastRow key={`${row.fg}-${row.bg}`} row={row} onFix={() => setTheme(fixPair(theme, row))} />
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tokens</CardTitle>
              <CardDescription>Pick a color or type a hex value.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6">
              {GROUPS.map((g) => (
                <div key={g.title} className="grid gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{g.title}</h3>
                  {g.keys.map((k) => (
                    <ColorField key={k} name={label(k)} value={theme.colors[k]} onChange={(hex) => setColor(k, hex)} />
                  ))}
                </div>
              ))}
              <div className="grid gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Gradient</h3>
                <div className="h-8 rounded-lg" style={{ background: `linear-gradient(135deg, ${theme.gradient.from}, ${theme.gradient.via}, ${theme.gradient.to})` }} />
                {(["from", "via", "to", "foreground"] as const).map((k) => (
                  <ColorField key={k} name={k === "foreground" ? "Text on gradient" : label(k)} value={theme.gradient[k]} onChange={(hex) => setGradient(k, hex)} />
                ))}
              </div>
              <div className="grid gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Aurora background</h3>
                {theme.aurora.map((c, i) => (
                  <ColorField key={i} name={`Color ${i + 1}`} value={c} onChange={(hex) => setAurora(i, hex)} />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6 @5xl:sticky @5xl:top-0">
          <Preview theme={theme} />
          <Tabs defaultValue="ts" variant="underline">
            <TabsList>
              <TabsTrigger value="ts">themes.ts</TabsTrigger>
              <TabsTrigger value="css">CSS</TabsTrigger>
              <TabsTrigger value="json">Share</TabsTrigger>
            </TabsList>
            <TabsContent value="ts" className="grid gap-2 pt-3">
              <p className="text-sm text-muted-foreground">
                Paste into the <code className="font-mono text-foreground">themes</code> object in <code className="font-mono text-foreground">themes.ts</code>, then run{" "}
                <code className="font-mono text-foreground">npx native-kit init</code> to regenerate the CSS.
              </p>
              <CodeBlock title="themes.ts" code={toThemesTs(draft.name, theme)} />
            </TabsContent>
            <TabsContent value="css" className="grid gap-2 pt-3">
              <p className="text-sm text-muted-foreground">The color variables alone, for trying the theme in a stylesheet without the CLI.</p>
              <CodeBlock title="theme.css" code={toCss(draft.name, theme)} />
            </TabsContent>
            <TabsContent value="json" className="grid gap-3 pt-3">
              <div className="flex items-center gap-2">
                <p className="flex-1 text-sm text-muted-foreground">Copy the theme as JSON to share it, or paste one to load it.</p>
                <CopyButton text={json} label="Copy theme JSON" />
              </div>
              <textarea
                aria-label="Theme JSON to load"
                className="surface-control min-h-28 rounded-lg border border-input p-3 font-mono text-xs"
                placeholder="Paste theme JSON here"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError("");
                }}
              />
              <div className="flex items-center gap-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!importText.trim()}
                  onClick={() => {
                    const parsed = parseThemeJson(importText);
                    if (!parsed) {
                      setImportError("That isn't a complete theme. It needs kind, dark, gradient, aurora and every color token.");
                      return;
                    }
                    setTheme(parsed);
                    setImportText("");
                  }}
                >
                  Load
                </Button>
                {importError ? <span className="text-sm text-destructive">{importError}</span> : null}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
