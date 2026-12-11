"use client";
import {
  Boxes, Download, Layers, Menu, Monitor, Palette, Smartphone, Sparkles, Terminal, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { examples } from "../examples";
import { MaterialsDemo, Preview } from "../previews";
import { Aurora } from "../kit/aurora";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../kit/card";
import { DotMotion } from "../kit/dot-motion";
import { Material } from "../kit/material";
import { Skeleton } from "../kit/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../kit/tabs";
import { ThemeProvider, useTheme } from "../kit/theme";
import { MaterialPicker, ThemeSelect } from "../kit/theme-picker";
import { themes, type ThemeName } from "../kit/themes";
import { ToastProvider } from "../kit/toast";
import { cn } from "../kit/utils";
import { webTemplates } from "../templates-map";
import { CodeBlock, Command } from "./code";
import { MotionPlayground } from "./motion";
import { getComponents, getTemplates, hasItem, loadItem, type Platform, type RegistryItem } from "./registry";

type Route =
  | { page: "overview" | "install" | "themes" | "materials" | "cli" }
  | { page: "component"; name: string }
  | { page: "template"; name: string; platform: Platform };

const GUIDES = [
  { page: "overview", label: "Overview", icon: Sparkles },
  { page: "install", label: "Installation", icon: Download },
  { page: "themes", label: "Themes", icon: Palette },
  { page: "materials", label: "Materials", icon: Layers },
  { page: "cli", label: "CLI", icon: Terminal },
] as const;

const components = getComponents();
const animations = getComponents("animation");
const everyComponent = [...components, ...animations];
const templates = getTemplates();

/** native-kit explorer: browse, preview and copy the shadcn-style kit for Next.js and Expo. */
export function NativeKitApp() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <ThemeProvider target={ref} storageKey="nk-explorer-theme" defaultTheme="dark" defaultMaterial="glass">
      <div ref={ref} className="nk-root" data-theme="dark" data-material="glass">
        <ToastProvider>
          <Shell />
        </ToastProvider>
      </div>
    </ThemeProvider>
  );
}

function Shell() {
  const [route, setRoute] = useState<Route>({ page: "overview" });
  const [navOpen, setNavOpen] = useState(false);
  const main = useRef<HTMLElement>(null);

  const go = (r: Route) => {
    setRoute(r);
    setNavOpen(false);
    main.current?.scrollTo({ top: 0 });
  };

  const isActive = (r: Route) => JSON.stringify(r) === JSON.stringify(route);

  return (
    <div className="nk-shell">
      <aside
        aria-label="native-kit navigation"
        className={cn(
          "nk-nav z-20 flex-col gap-5 overflow-y-auto border-r border-border surface px-3 py-4",
          navOpen ? "flex" : "hidden @3xl:flex"
        )}
      >
        <div className="flex items-center gap-2 px-2">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Boxes className="size-4" /></span>
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-tight">native-kit</div>
            <div className="text-xs text-muted-foreground">Next.js + Expo</div>
          </div>
          <button type="button" aria-label="Close menu" onClick={() => setNavOpen(false)} className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-muted @3xl:hidden">
            <X className="size-4" />
          </button>
        </div>
        <NavGroup title="Guides">
          {GUIDES.map((g) => (
            <NavItem key={g.page} active={isActive({ page: g.page })} onClick={() => go({ page: g.page })}>
              <g.icon className="size-4" /> {g.label}
            </NavItem>
          ))}
        </NavGroup>
        <NavGroup title={`Components · ${components.length}`}>
          {components.map((c) => (
            <NavItem key={c.name} active={isActive({ page: "component", name: c.name })} onClick={() => go({ page: "component", name: c.name })}>
              {c.title}
              {c.platforms.length === 1 ? (
                <span className="ml-auto text-muted-foreground" title={c.platforms[0] === "web" ? "Web only" : "Mobile only"}>
                  {c.platforms[0] === "web" ? <Monitor className="size-3.5" /> : <Smartphone className="size-3.5" />}
                </span>
              ) : null}
            </NavItem>
          ))}
        </NavGroup>
        <NavGroup title={`Animations · ${animations.length}`}>
          {animations.map((c) => (
            <NavItem key={c.name} active={isActive({ page: "component", name: c.name })} onClick={() => go({ page: "component", name: c.name })}>
              {c.title}
              {c.name === "dot-motion" ? <span className="ml-auto text-muted-foreground" title="Powered by Dotmotion"><Sparkles className="size-3.5" /></span> : null}
            </NavItem>
          ))}
        </NavGroup>
        <NavGroup title="Templates">
          {templates.map((t) => (
            <NavItem
              key={`${t.platform}-${t.name}`}
              active={isActive({ page: "template", name: t.name, platform: t.platform })}
              onClick={() => go({ page: "template", name: t.name, platform: t.platform })}
            >
              {t.title}
              <span className="ml-auto text-muted-foreground">{t.platform === "web" ? <Monitor className="size-3.5" /> : <Smartphone className="size-3.5" />}</span>
            </NavItem>
          ))}
        </NavGroup>
      </aside>

      <div className="relative isolate flex min-h-0 min-w-0 flex-col">
        <Aurora intensity="subtle" />
        <header className="flex items-center gap-2 border-b border-border surface px-3 py-2">
          <button type="button" aria-label="Open menu" onClick={() => setNavOpen(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted @3xl:hidden">
            <Menu className="size-4" />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{title(route)}</h1>
          <ThemeSelect className="w-36" />
          <MaterialPicker className="hidden @2xl:inline-flex" />
        </header>
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
          <div className={cn("mx-auto w-full px-4 py-6 @2xl:px-8", route.page === "template" ? "max-w-6xl" : "max-w-4xl")}>
            <Page route={route} go={go} />
          </div>
        </main>
      </div>
    </div>
  );
}

function title(r: Route) {
  if (r.page === "component") return everyComponent.find((c) => c.name === r.name)?.title ?? r.name;
  if (r.page === "template") return templates.find((t) => t.name === r.name)?.title ?? r.name;
  return GUIDES.find((g) => g.page === r.page)?.label ?? "";
}

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title}>
      <div className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{title}</div>
      <ul className="grid gap-px">{children}</ul>
    </nav>
  );
}

function NavItem({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={onClick}
        className={cn(
          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
          active ? "bg-primary text-primary-foreground" : "text-foreground/85 hover:bg-muted hover:text-foreground"
        )}
      >
        {children}
      </button>
    </li>
  );
}

function Page({ route, go }: { route: Route; go: (r: Route) => void }) {
  switch (route.page) {
    case "overview": return <Overview go={go} />;
    case "install": return <Install />;
    case "themes": return <Themes />;
    case "materials": return <Materials />;
    case "cli": return <Cli />;
    case "component": return <ComponentPage key={route.name} name={route.name} />;
    case "template": return <TemplatePage key={route.platform + route.name} name={route.name} platform={route.platform} />;
  }
}

/* ---------- Building blocks ---------- */

function Lead({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 text-muted-foreground">{children}</p>
    </div>
  );
}

function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-8 text-base font-semibold">{children}</h3>;
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{children}</p>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">{children}</code>;
}

/* ---------- Guides ---------- */

const SHOWCASE = [
  { name: "particle-text", preset: "vortex-title" },
  { name: "confetti", preset: "confetti-burst" },
  { name: "fire", preset: "campfire" },
  { name: "starfield", preset: "shooting-stars" },
];

function Overview({ go }: { go: (r: Route) => void }) {
  const webCount = components.filter((c) => c.platforms.includes("web")).length;
  const nativeCount = components.filter((c) => c.platforms.includes("native")).length;
  return (
    <>
      <section className="relative isolate overflow-hidden rounded-2xl border border-border px-6 py-10 @2xl:px-10">
        <Aurora intensity="vivid" />
        <Badge variant="outline" className="mb-4">Copy-in components · you own the code</Badge>
        <h2 className="max-w-xl text-3xl font-semibold tracking-tight @2xl:text-4xl">One kit for your Next.js site and your Expo app.</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          shadcn-style components for web and mobile, with DaisyUI-style themes and glass materials. The CLI copies the source into
          your project, so you can change anything.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={() => go({ page: "install" })}>Get started</Button>
          <Button variant="glass" onClick={() => go({ page: "component", name: "button" })}>Browse components</Button>
        </div>
        <Command className="mt-6 max-w-md">npx native-kit add button card dialog</Command>
      </section>

      <div className="mt-6 grid gap-3 @2xl:grid-cols-4">
        {[
          [String(webCount), "web components"],
          [String(nativeCount), "mobile components"],
          [String(Object.keys(themes).length), "themes"],
          [String(templates.length), "templates"],
        ].map(([n, l]) => (
          <Card key={l}>
            <CardContent className="p-4">
              <div className="text-2xl font-semibold">{n}</div>
              <div className="text-xs text-muted-foreground">{l}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <H3>Animations</H3>
      <P>Particle effects powered by Dotmotion: the same engine, presets and Google Fonts as the editor. Open any of them in Dotmotion to keep tuning.</P>
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
        {SHOWCASE.map((s) => (
          <button key={s.name} type="button" onClick={() => go({ page: "component", name: s.name })} className="text-left">
            <Card className="h-full overflow-hidden transition-transform hover:-translate-y-0.5">
              <div className="bg-black">
                <DotMotion preset={s.preset} interaction="none" replayOnTap={false} label="" />
              </div>
              <CardContent className="p-3 text-sm font-medium">{everyComponent.find((c) => c.name === s.name)?.title}</CardContent>
            </Card>
          </button>
        ))}
      </div>

      <H3>Materials</H3>
      <P>Every component can be solid, glass or frosted. Switch the material in the toolbar and the whole kit follows.</P>
      <MaterialsDemo />

      <H3>Templates</H3>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {templates.filter((t) => t.platform === "web").map((t) => (
          <button key={t.name} type="button" onClick={() => go({ page: "template", name: t.name, platform: "web" })} className="text-left">
            <Card className="h-full transition-transform hover:-translate-y-0.5">
              <CardHeader>
                <CardTitle className="text-base">{t.title}</CardTitle>
                <CardDescription>{t.description}</CardDescription>
              </CardHeader>
            </Card>
          </button>
        ))}
      </div>
    </>
  );
}

function Install() {
  return (
    <>
      <Lead title="Installation">Add native-kit to a Next.js site or an Expo app. The CLI works out which one it is.</Lead>
      <Tabs defaultValue="next">
        <TabsList>
          <TabsTrigger value="next"><Monitor className="size-4" /> Next.js</TabsTrigger>
          <TabsTrigger value="expo"><Smartphone className="size-4" /> Expo</TabsTrigger>
        </TabsList>
        <TabsContent value="next" className="mt-4">
          <P>Works with the App Router and Tailwind CSS v4, the default in new Next.js apps.</P>
          <Steps
            steps={[
              ["Create an app, or use your own", <Command key="c">npx create-next-app@latest my-app --tailwind --app</Command>],
              ["Add the theme files", <Command key="c">npx native-kit init</Command>],
              ["Wrap the app in ThemeProvider", <CodeBlock key="c" title="app/layout.tsx" code={LAYOUT} />],
              ["Add components", <Command key="c">npx native-kit add button card dialog</Command>],
            ]}
          />
        </TabsContent>
        <TabsContent value="expo" className="mt-4">
          <P>Uses NativeWind v4 (Tailwind CSS 3) and expo-blur for glass. Everything works in Expo Go.</P>
          <Steps
            steps={[
              ["Install NativeWind", <div key="c" className="grid gap-2"><Command>npx expo install nativewind react-native-reanimated react-native-safe-area-context</Command><Command>npx expo install --dev tailwindcss@^3.4.17</Command></div>],
              ["Add the theme files and Tailwind preset", <Command key="c">npx native-kit init</Command>],
              ["Add components", <Command key="c">npx native-kit add button card dialog</Command>],
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}

const LAYOUT = `import "./globals.css";
import { ThemeProvider } from "@/components/ui/theme";
import { ThemeScript } from "@/components/ui/theme-script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><ThemeScript /></head>
      <body>
        <ThemeProvider defaultMaterial="glass">{children}</ThemeProvider>
      </body>
    </html>
  );
}`;

function Steps({ steps }: { steps: [string, React.ReactNode][] }) {
  return (
    <ol className="grid gap-5">
      {steps.map(([label, body], i) => (
        <li key={label} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
          <span className="grid size-7 place-items-center rounded-full border border-border surface text-xs font-semibold">{i + 1}</span>
          <div className="grid gap-2 pt-0.5">
            <div className="text-sm font-medium">{label}</div>
            {body}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Themes() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <Lead title="Themes">Eight DaisyUI-style themes. Every component reads the same color tokens, so one switch restyles everything.</Lead>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {(Object.keys(themes) as ThemeName[]).map((name) => {
          const t = themes[name];
          const swatch = [t.colors.background, t.colors.primary, t.colors.secondary, t.colors.accent, t.colors.muted];
          return (
            <button
              key={name}
              type="button"
              aria-pressed={theme === name}
              onClick={() => setTheme(name)}
              className={cn(
                "overflow-hidden rounded-xl border text-left transition-shadow",
                theme === name ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-foreground/30"
              )}
              style={{ background: t.colors.card, color: t.colors.cardForeground }}
            >
              <div className="flex h-14">
                {swatch.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
              </div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-sm font-medium capitalize">{name}</span>
                <span className="text-xs opacity-60">{t.dark ? "dark" : "light"}</span>
              </div>
            </button>
          );
        })}
      </div>
      <H3>Switch themes in code</H3>
      <CodeBlock title="theme-toggle.tsx" code={`const { theme, setTheme, material, setMaterial } = useTheme();

setTheme("ocean");      // or "system"
setMaterial("frosted"); // solid | glass | frosted`} />
      <H3>Add your own</H3>
      <P>Copy a block in <Code>themes.ts</Code>, rename it and change the hex values. <Code>npx native-kit init</Code> regenerates the CSS.</P>
    </>
  );
}

function Materials() {
  return (
    <>
      <Lead title="Materials">Solid, glass or frosted. Set it for the whole app, a section, or one component.</Lead>
      <MaterialsDemo />
      <H3>For the whole app</H3>
      <CodeBlock title="app/layout.tsx" code={`<ThemeProvider defaultMaterial="glass">{children}</ThemeProvider>`} />
      <H3>For one section</H3>
      <CodeBlock title="page.tsx" code={`<Material value="frosted">
  <Card>…</Card>
</Material>`} />
      <H3>Give glass something to blur</H3>
      <P>Glass needs color behind it. Put an <Code>{"<Aurora />"}</Code> or an image behind glass surfaces.</P>
      <div className="relative isolate grid place-items-center overflow-hidden rounded-xl border border-border p-10">
        <Aurora intensity="vivid" />
        <Material value="glass">
          <Card className="w-64">
            <CardHeader>
              <CardTitle>Glass card</CardTitle>
              <CardDescription>Blurring the aurora behind it.</CardDescription>
            </CardHeader>
          </Card>
        </Material>
      </div>
    </>
  );
}

const CLI_OPTIONS: [string, string][] = [
  ["--platform web|native", "Override detection. Next.js or react-dom → web; Expo or react-native → native."],
  ["--dir <path>", "Where components go. Default components/ui (src/components/ui if you use src/)."],
  ["--css <path>", "Web only: where kit.css goes. Default: next to your globals.css."],
  ["--registry <url>", "Install from another registry, such as your own fork. Also NATIVE_KIT_REGISTRY."],
  ["--overwrite", "Replace files that already exist. Without it, existing files are skipped."],
  ["--no-install", "Print the npm packages instead of installing them."],
];

function Cli() {
  return (
    <>
      <Lead title="CLI">Copies components into your app, with the other components and npm packages they need.</Lead>
      <H3>init</H3>
      <P>Adds the theme files (and the Tailwind preset on mobile) and installs what they need.</P>
      <Command>npx native-kit init</Command>
      <H3>add</H3>
      <P>Adds components and anything they depend on. Run it again any time to add more.</P>
      <div className="grid gap-2">
        <Command>npx native-kit add button card dialog</Command>
        <Command>npx native-kit add --all</Command>
      </div>
      <H3>list</H3>
      <Command>npx native-kit list</Command>
      <H3>Options</H3>
      <div className="overflow-x-auto rounded-xl border border-border surface">
        <table className="w-full text-left text-sm">
          <tbody>
            {CLI_OPTIONS.map(([flag, desc]) => (
              <tr key={flag} className="border-b border-border last:border-0">
                <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-xs">{flag}</td>
                <td className="px-4 py-3 text-muted-foreground">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------- Components and templates ---------- */

function usePlatforms(name: string) {
  return useMemo(() => (["web", "native"] as Platform[]).filter((p) => hasItem(p, name)), [name]);
}

function ComponentPage({ name }: { name: string }) {
  const entry = everyComponent.find((c) => c.name === name);
  const platforms = usePlatforms(name);
  const motion = entry?.category === "animation";
  const [platform, setPlatform] = useState<Platform>(platforms[0] ?? "web");
  const example = examples[name]?.[platform];
  if (!entry) return null;
  return (
    <>
      <Lead title={entry.title}>{entry.description}</Lead>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PlatformSwitch platforms={platforms} value={platform} onChange={setPlatform} />
        {motion ? <Badge variant="secondary">Powered by Dotmotion</Badge> : null}
        {entry.registryDependencies.filter((d) => d !== "core").map((d) => <Badge key={d} variant="outline">uses {d}</Badge>)}
      </div>
      <Tabs defaultValue="preview">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="source">Source</TabsTrigger>
        </TabsList>
        <TabsContent value="preview" className="mt-4">
          {motion ? <MotionPlayground name={name} /> : <Preview name={name} />}
          {platform === "native" ? <P><span className="mt-2 block">The preview shows the web version; the Expo version looks the same.</span></P> : null}
        </TabsContent>
        <TabsContent value="usage" className="mt-4">
          {example ? <CodeBlock title={`${name}.${platform === "web" ? "tsx" : "native.tsx"}`} code={example} /> : <P>No usage example for this platform yet. See the source.</P>}
        </TabsContent>
        <TabsContent value="source" className="mt-4">
          <Source key={platform} platform={platform} name={name} />
        </TabsContent>
      </Tabs>
      <H3>Install</H3>
      <Command>{`npx native-kit add ${name}`}</Command>
    </>
  );
}

function PlatformSwitch({ platforms, value, onChange }: { platforms: Platform[]; value: Platform; onChange: (p: Platform) => void }) {
  return (
    <div role="radiogroup" aria-label="Platform" className="inline-flex rounded-lg border border-border surface p-0.5">
      {(["web", "native"] as Platform[]).map((p) => {
        const available = platforms.includes(p);
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={value === p}
            disabled={!available}
            onClick={() => onChange(p)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40",
              value === p ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {p === "web" ? <Monitor className="size-3.5" /> : <Smartphone className="size-3.5" />}
            {p === "web" ? "Next.js" : "Expo"}
            {!available ? <span className="sr-only"> (not available)</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function Source({ platform, name }: { platform: Platform; name: string }) {
  const [item, setItem] = useState<RegistryItem | null | undefined>(undefined);
  const [file, setFile] = useState(0);
  useEffect(() => {
    let live = true;
    loadItem(platform, name).then((i) => live && setItem(i));
    return () => { live = false; };
  }, [platform, name]);

  if (item === undefined) return <Skeleton className="h-64 w-full" />;
  if (!item) return <P>Not available for this platform.</P>;
  const current = item.files[file];
  return (
    <div className="grid gap-3">
      {item.dependencies.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          npm: {item.dependencies.map((d) => <Badge key={d} variant="secondary">{d}</Badge>)}
        </div>
      ) : null}
      {item.files.length > 1 ? (
        <div role="tablist" aria-label="Files" className="flex flex-wrap gap-1">
          {item.files.map((f, i) => (
            <button
              key={f.path}
              type="button"
              role="tab"
              aria-selected={i === file}
              onClick={() => setFile(i)}
              className={cn("rounded-md px-2 py-1 font-mono text-xs", i === file ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {f.path.split("/").pop()}
            </button>
          ))}
        </div>
      ) : null}
      {current ? <CodeBlock title={current.path} code={current.content} /> : null}
    </div>
  );
}

function TemplatePage({ name, platform }: { name: string; platform: Platform }) {
  const entry = templates.find((t) => t.name === name && t.platform === platform);
  const Live = platform === "web" ? webTemplates[name] : undefined;
  if (!entry) return null;
  return (
    <>
      <Lead title={entry.title}>{entry.description}</Lead>
      <Tabs defaultValue={Live ? "preview" : "source"}>
        <TabsList>
          {Live ? <TabsTrigger value="preview">Preview</TabsTrigger> : null}
          <TabsTrigger value="source">Source</TabsTrigger>
        </TabsList>
        {Live ? (
          <TabsContent value="preview" className="mt-4">
            <div className="nk-frame overflow-hidden rounded-xl border border-border">
              <div className="h-[560px] overflow-y-auto">
                <Live className="min-h-full" />
              </div>
            </div>
          </TabsContent>
        ) : null}
        <TabsContent value="source" className="mt-4">
          {platform === "native" ? <P>An Expo screen. Add it to your app and open it in Expo Go.</P> : null}
          <Source platform={platform} name={name} />
        </TabsContent>
      </Tabs>
      <H3>Install</H3>
      <Command>{`npx native-kit add ${name}${platform === "native" ? " --platform native" : ""}`}</Command>
    </>
  );
}
