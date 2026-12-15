"use client";
import { Check, Monitor, Smartphone } from "lucide-react";
import { Aurora } from "../kit/aurora";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { Card, CardDescription, CardHeader, CardTitle } from "../kit/card";
import { Input } from "../kit/input";
import { Material } from "../kit/material";
import { Table, TableBody, TableCell, TableRow } from "../kit/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../kit/tabs";
import { useTheme } from "../kit/theme";
import { themes, type ThemeName } from "../kit/themes";
import { cn } from "../kit/utils";
import { CodeBlock, Command } from "./code";
import { SectionHead } from "./overview";
import { classicThemes, gradientThemes } from "./theme-menu";

function P({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{children}</p>;
}
function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 mt-10 text-base font-semibold">{children}</h3>;
}
function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">{children}</code>;
}

function Steps({ steps }: { steps: [string, React.ReactNode][] }) {
  return (
    <ol className="relative grid gap-6">
      {steps.map(([label, body], i) => (
        <li key={label} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-4">
          {i < steps.length - 1 ? <span aria-hidden="true" className="absolute left-[15px] top-9 bottom-[-1rem] w-px bg-gradient [--gradient-angle:180deg] opacity-50" /> : null}
          <span className="relative grid size-8 place-items-center rounded-full bg-gradient text-xs font-semibold text-gradient-foreground">{i + 1}</span>
          <div className="grid gap-2 pt-1">
            <div className="text-sm font-medium">{label}</div>
            {body}
          </div>
        </li>
      ))}
    </ol>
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
        <ThemeProvider defaultTheme="nebula" defaultMaterial="glass">{children}</ThemeProvider>
      </body>
    </html>
  );
}`;

export function InstallPage() {
  return (
    <div className="max-w-3xl">
      <SectionHead eyebrow="Get started" title="Installation" text="Add native-kit to a Next.js site or an Expo app. The CLI works out which one it is." />
      <Tabs defaultValue="next" variant="underline">
        <TabsList>
          <TabsTrigger value="next">
            <Monitor /> Next.js
          </TabsTrigger>
          <TabsTrigger value="expo">
            <Smartphone /> Expo
          </TabsTrigger>
        </TabsList>
        <TabsContent value="next" className="mt-6">
          <P>Works with the App Router and Tailwind CSS v4, the default in new Next.js apps.</P>
          <Steps
            steps={[
              ["Create an app, or use your own", <Command key="c">npx create-next-app@latest my-app --tailwind --app</Command>],
              ["Add the theme files", <Command key="c">npx native-kit init</Command>],
              ["Wrap the app in ThemeProvider", <CodeBlock key="c" title="app/layout.tsx" code={LAYOUT} />],
              ["Add components", <Command key="c">npx native-kit add button card select command</Command>],
            ]}
          />
        </TabsContent>
        <TabsContent value="expo" className="mt-6">
          <P>Uses NativeWind v4 (Tailwind CSS 3) and expo-blur for glass. Everything works in Expo Go. The gradient themes work on mobile too.</P>
          <Steps
            steps={[
              [
                "Install NativeWind",
                <div key="c" className="grid gap-2">
                  <Command>npx expo install nativewind react-native-reanimated react-native-safe-area-context</Command>
                  <Command>npx expo install --dev tailwindcss@^3.4.17</Command>
                </div>,
              ],
              ["Add the theme files and Tailwind preset", <Command key="c">npx native-kit init</Command>],
              ["Add components", <Command key="c">npx native-kit add button card dialog</Command>],
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ThemeCard({ name }: { name: ThemeName }) {
  const { setting, setTheme } = useTheme();
  const t = themes[name];
  const selected = setting === name;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => setTheme(name)}
      className={cn(
        "group cursor-pointer rounded-2xl p-1 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none",
        selected ? "bg-gradient glow-sm" : "bg-border/60"
      )}
    >
      {/* A real preview: the card is themed with this theme, whatever the app's theme is */}
      <div className="nk-root overflow-hidden rounded-[13px]" data-theme={name} data-material="solid">
        <div className="relative isolate grid gap-3 p-4">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-mesh" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold capitalize">{name}</span>
            {selected ? (
              <span className="grid size-5 place-items-center rounded-full bg-gradient text-gradient-foreground">
                <Check className="size-3" />
              </span>
            ) : (
              <Badge variant="outline" size="sm">{t.dark ? "dark" : "light"}</Badge>
            )}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-gradient">Aa · 1,284</div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 items-center rounded-full bg-gradient px-3 text-xs font-medium text-gradient-foreground">Gradient</span>
            <span className="inline-flex h-7 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">Primary</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-2/3 rounded-full bg-gradient" />
          </div>
        </div>
      </div>
    </button>
  );
}

export function ThemesPage() {
  return (
    <div>
      <SectionHead
        eyebrow="Theming"
        title="Themes"
        text="Sixteen themes: eight built around a gradient, eight classic. Every component reads the same tokens, so one switch restyles everything."
      />
      <h3 className="mb-3 text-sm font-semibold">Gradient</h3>
      <div role="radiogroup" aria-label="Gradient themes" className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
        {gradientThemes.map((n) => (
          <ThemeCard key={n} name={n} />
        ))}
      </div>
      <h3 className="mb-3 mt-10 text-sm font-semibold">Classic</h3>
      <div role="radiogroup" aria-label="Classic themes" className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
        {classicThemes.map((n) => (
          <ThemeCard key={n} name={n} />
        ))}
      </div>
      <H3>Switch in code</H3>
      <CodeBlock
        title="theme-toggle.tsx"
        code={`const { theme, setTheme, material, setMaterial } = useTheme();

setTheme("borealis");    // or "system"
setMaterial("frosted");  // solid | glass | frosted`}
      />
      <H3>Add your own</H3>
      <P>
        Copy a block in <Code>themes.ts</Code>, rename it, set <Code>kind</Code>, the colors and the three gradient stops, then run{" "}
        <Code>npx native-kit init</Code> to regenerate the CSS.
      </P>
    </div>
  );
}

const UTILITIES: [string, string, React.ReactNode][] = [
  ["bg-gradient", "Fills with the theme gradient.", <div key="a" className="h-10 w-full rounded-lg bg-gradient" />],
  ["bg-gradient-soft", "A faint wash for tinted cards and sections.", <div key="a" className="h-10 w-full rounded-lg border border-border bg-gradient-soft" />],
  ["bg-mesh", "Soft blobs of the gradient colors, for heroes.", <div key="a" className="h-10 w-full rounded-lg border border-border bg-background bg-mesh" />],
  ["text-gradient", "Gradient-filled text.", <span key="a" className="text-2xl font-bold tracking-tight text-gradient">Headline</span>],
  ["border-gradient", "A gradient border that works on glass too.", <div key="a" className="surface h-10 w-full rounded-lg border border-gradient" />],
  ["glow", "Colored light in the gradient's colors.", <div key="a" className="h-10 w-full rounded-lg bg-gradient glow" />],
  ["shine", "A band of light sweeping across.", <Badge key="a" variant="shine">Pro</Badge>],
  ["gradient-animate", "Slowly pans any gradient.", <div key="a" className="gradient-animate h-10 w-full rounded-lg bg-gradient" />],
];

export function GradientsPage() {
  return (
    <div className="max-w-4xl">
      <SectionHead
        eyebrow="Theming"
        title="Gradients"
        text="Every theme has a signature gradient: three stops and a text color that reads on them. These utilities follow the active theme."
      />
      <Table variant="bordered">
        <TableBody>
          {UTILITIES.map(([u, d, sample]) => (
            <TableRow key={u}>
              <TableCell className="w-44 font-mono text-xs font-semibold">{u}</TableCell>
              <TableCell className="text-muted-foreground">{d}</TableCell>
              <TableCell className="w-48">{sample}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <H3>Use them</H3>
      <CodeBlock
        title="page.tsx"
        code={`<h1 className="text-5xl font-bold text-gradient">Ship faster</h1>

<button className="rounded-full bg-gradient px-6 py-3 text-gradient-foreground glow">Get started</button>

<section className="bg-background bg-mesh">…</section>

<div className="surface rounded-xl border border-gradient p-6">Glass-friendly gradient border</div>`}
      />
      <P>
        Turn a gradient with <Code>[--gradient-angle:90deg]</Code>. In CSS, <Code>var(--gradient)</Code> is the whole gradient and{" "}
        <Code>--gradient-from</Code>, <Code>--gradient-via</Code>, <Code>--gradient-to</Code> are the stops; as Tailwind colors they are{" "}
        <Code>gradient-from</Code>, <Code>gradient-via</Code>, <Code>gradient-to</Code> and <Code>gradient-foreground</Code>.
      </P>
      <H3>Contrast, checked</H3>
      <P>
        Light themes use deep stops with white text, dark themes luminous stops with dark text. Every stop has at least 4.5:1 contrast with its
        text color and 3:1 with the theme background, so gradient buttons and headlines stay readable in all sixteen themes.
      </P>
    </div>
  );
}

export function MaterialsPage() {
  return (
    <div className="max-w-4xl">
      <SectionHead eyebrow="Theming" title="Materials" text="Solid, glass or frosted. Set it for the whole app, a section, or one component." />
      <div className="relative isolate grid gap-4 overflow-hidden rounded-2xl border border-border p-6 @2xl:grid-cols-3">
        <Aurora intensity="vivid" />
        {(["solid", "glass", "frosted"] as const).map((m) => (
          <Material key={m} value={m}>
            <Card>
              <CardHeader>
                <CardTitle className="capitalize">{m}</CardTitle>
                <CardDescription>{m === "solid" ? "Opaque, classic." : m === "glass" ? "Blurred and see-through." : "Heavier blur, more opaque."}</CardDescription>
                <Input placeholder="Type here" aria-label={`${m} input`} className="mt-3" />
                <Button variant="outline" size="sm" className="mt-2 w-fit">
                  Button
                </Button>
              </CardHeader>
            </Card>
          </Material>
        ))}
      </div>
      <H3>For the whole app</H3>
      <CodeBlock title="app/layout.tsx" code={`<ThemeProvider defaultMaterial="glass">{children}</ThemeProvider>`} />
      <H3>For one section or component</H3>
      <CodeBlock title="page.tsx" code={`<Material value="frosted">\n  <Card>…</Card>\n</Material>\n\n<Card material="glass">…</Card>`} />
      <P>Glass needs color behind it: put an Aurora, a GradientMesh or an image behind glass surfaces.</P>
    </div>
  );
}

const CLI_OPTIONS: [string, string][] = [
  ["--platform web|native", "Override detection. Next.js or react-dom → web; Expo or react-native → native."],
  ["--dir <path>", "Where components go. Default components/ui (src/components/ui if you use src/)."],
  ["--css <path>", "Web only: where kit.css goes. Default: next to your globals.css."],
  ["--registry <url>", "Install from another registry, such as your fork. Also NATIVE_KIT_REGISTRY."],
  ["--overwrite", "Replace files that already exist. Without it, existing files are skipped."],
  ["--no-install", "Print the npm packages instead of installing them."],
];

export function CliPage() {
  return (
    <div className="max-w-3xl">
      <SectionHead eyebrow="Get started" title="CLI" text="Copies components into your app, with the components and npm packages they depend on." />
      <div className="grid gap-6">
        <div>
          <H3>init</H3>
          <P>Adds the theme files (and the Tailwind preset on mobile) and installs what they need.</P>
          <Command>npx native-kit init</Command>
        </div>
        <div>
          <H3>add</H3>
          <P>Adds components and anything they depend on. Run it again any time to add more.</P>
          <div className="grid gap-2">
            <Command>npx native-kit add button select command</Command>
            <Command>npx native-kit add --all</Command>
          </div>
        </div>
        <div>
          <H3>list</H3>
          <Command>npx native-kit list</Command>
        </div>
        <div>
          <H3>Options</H3>
          <Table variant="bordered">
            <TableBody>
              {CLI_OPTIONS.map(([flag, desc]) => (
                <TableRow key={flag}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{flag}</TableCell>
                  <TableCell className="text-muted-foreground">{desc}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
