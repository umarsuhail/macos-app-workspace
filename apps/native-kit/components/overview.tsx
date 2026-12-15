"use client";
import {
  ArrowRight, Blocks, Droplets, Layers, LayoutTemplate, Monitor, MousePointerClick, Navigation, Palette, Smartphone, Sparkles, SquareStack,
  TextCursorInput, Type, Wand2, MessageSquareWarning, Table2,
} from "lucide-react";
import { useState } from "react";
import { GridPattern, GradientMesh, Noise } from "../kit/backgrounds";
import { Badge } from "../kit/badge";
import { BentoCard, BentoGrid } from "../kit/bento";
import { BorderBeam } from "../kit/border-beam";
import { Button } from "../kit/button";
import { Card } from "../kit/card";
import { GradientText } from "../kit/gradient-text";
import { Marquee } from "../kit/marquee";
import { NumberTicker } from "../kit/number-ticker";
import { SegmentedControl } from "../kit/segmented-control";
import { useTheme } from "../kit/theme";
import { themes, type ThemeName } from "../kit/themes";
import { cn } from "../kit/utils";
import { webTemplates } from "../templates-map";
import { DotMotion } from "../kit/dot-motion";
import type { Go } from "./app";
import { Command } from "./code";
import { DemoThumb } from "./demos";
import { categories, components, templates, type Platform } from "./registry";
import { ThemeChip, gradientThemes } from "./theme-menu";
import { CodeBlock } from "./code";
import { loadItem } from "./registry";
import { useEffect } from "react";
import { Skeleton } from "../kit/skeleton";

const SHOWCASE = [
  { name: "particle-text", preset: "vortex-title" },
  { name: "confetti", preset: "confetti-burst" },
  { name: "fire", preset: "campfire" },
  { name: "starfield", preset: "shooting-stars" },
];

const categoryIcons: Record<string, React.ReactNode> = {
  Animation: <Sparkles />,
  Actions: <MousePointerClick />,
  Forms: <TextCursorInput />,
  "Data display": <Table2 />,
  Feedback: <MessageSquareWarning />,
  Overlays: <SquareStack />,
  Navigation: <Navigation />,
  Typography: <Type />,
  Layout: <Blocks />,
  Effects: <Wand2 />,
  Theming: <Palette />,
};

export function OverviewPage({ go }: { go: Go }) {
  const { setTheme, theme } = useTheme();
  const web = components.filter((c) => c.platforms.includes("web")).length;
  return (
    <div className="flex min-w-0 flex-col gap-16">
      <section className="relative isolate overflow-hidden rounded-3xl border border-border px-6 py-14 text-center @2xl:px-12 @2xl:py-20">
        <GradientMesh />
        <GridPattern size={36} />
        <Noise />
        <Badge variant="shine" size="lg" className="mx-auto">
          <Sparkles /> 2.0 · gradient themes &amp; {web} components
        </Badge>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight @2xl:text-6xl">
          Build any interface, <GradientText animate="pan">beautifully</GradientText>.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground @2xl:text-lg">
          A shadcn-style kit for Next.js and Expo: copy-in components, sixteen themes, glass materials and effects that feel premium.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="glow" size="lg" pill onClick={() => go({ page: "components" })}>
            Browse components <ArrowRight />
          </Button>
          <Button variant="glass" size="lg" pill onClick={() => go({ page: "install" })}>
            Install
          </Button>
        </div>
        <Command className="mx-auto mt-8 max-w-sm text-left">npx native-kit add button card</Command>
      </section>

      <section className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {[
          { n: web, label: "web components" },
          { n: Object.keys(themes).length, label: "themes" },
          { n: 3, label: "materials" },
          { n: templates.length, label: "templates" },
        ].map((s) => (
          <Card key={s.label} variant="soft" className="p-5">
            <NumberTicker value={s.n} className="text-3xl font-semibold tracking-tight" />
            <div className="text-sm text-muted-foreground">{s.label}</div>
          </Card>
        ))}
      </section>

      <section>
        <SectionHead eyebrow="Explore" title="Everything you need, in order" text="Eleven categories, from buttons and forms to motion, effects and particle animation." />
        <BentoGrid className="@2xl:grid-cols-2 @5xl:grid-cols-3">
          {categories.map((c, i) => (
            <BentoCard
              key={c.name}
              role="button"
              tabIndex={0}
              onClick={() => go({ page: "components" })}
              onKeyDown={(e) => e.key === "Enter" && go({ page: "components" })}
              className={cn("cursor-pointer", i === 0 && "@5xl:col-span-2")}
              variant={i === 0 ? "glow" : "default"}
              icon={categoryIcons[c.name] ?? <Blocks />}
              title={
                <span className="flex items-center gap-2">
                  {c.name} <Badge variant="soft" size="sm">{c.items.length}</Badge>
                </span>
              }
              description={c.items.map((x) => x.title).join(" · ")}
              background={i === 0 ? <GradientMesh /> : undefined}
            />
          ))}
        </BentoGrid>
      </section>

      <section>
        <SectionHead
          eyebrow="Animation"
          title="Particle effects, powered by Dotmotion"
          text="The same engine, presets and Google Fonts as the editor. Open any of them in Dotmotion to keep tuning."
        />
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          {SHOWCASE.map((s) => (
            <Card
              key={s.name}
              interactive
              role="button"
              tabIndex={0}
              onClick={() => go({ page: "component", name: s.name })}
              onKeyDown={(e) => e.key === "Enter" && go({ page: "component", name: s.name })}
              className="overflow-hidden"
            >
              <div className="bg-black">
                <DotMotion preset={s.preset} interaction="none" replayOnTap={false} label="" />
              </div>
              <div className="p-3 text-sm font-medium">{components.find((c) => c.name === s.name)?.title}</div>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <SectionHead eyebrow="Themes" title="Gradient themes" text="Built around a signature gradient, with contrast checked for every stop. Click one to try it." />
        <Marquee pauseOnHover duration={40} gap="0.75rem">
          {gradientThemes.map((n: ThemeName) => (
            <button
              key={n}
              type="button"
              onClick={() => setTheme(n)}
              className={cn(
                "grid w-44 cursor-pointer gap-2 rounded-xl border border-border surface p-2 text-left transition-transform hover:-translate-y-0.5",
                theme === n && "border-gradient"
              )}
            >
              <ThemeChip name={n} className="h-16" />
              <span className="px-1 text-sm font-medium capitalize">{n}</span>
            </button>
          ))}
        </Marquee>
      </section>

      <section>
        <SectionHead eyebrow="Templates" title="Start from a whole screen" text="Pages built from the kit, ready to copy." />
        <div className="grid gap-4 @2xl:grid-cols-2">
          {templates
            .filter((t) => t.platform === "web")
            .map((t) => (
              <Card
                key={t.name}
                interactive
                variant="default"
                role="button"
                tabIndex={0}
                onClick={() => go({ page: "template", name: t.name, platform: "web" })}
                onKeyDown={(e) => e.key === "Enter" && go({ page: "template", name: t.name, platform: "web" })}
                className="relative overflow-hidden p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-gradient-soft">
                    <LayoutTemplate className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium">{t.title}</div>
                    <div className="truncate text-sm text-muted-foreground">{t.description}</div>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      </section>

      <section className="relative overflow-hidden rounded-3xl border border-border surface p-8 text-center @2xl:p-12">
        <h2 className="text-2xl font-semibold tracking-tight @2xl:text-3xl">
          You own every line. <span className="text-gradient">No lock-in.</span>
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-muted-foreground">The CLI copies components into your project. Change anything.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="gradient" pill onClick={() => go({ page: "install" })}>
            Get started
          </Button>
          <Button variant="ghost" pill onClick={() => go({ page: "gradients" })}>
            <Droplets /> Gradient utilities
          </Button>
          <Button variant="ghost" pill onClick={() => go({ page: "materials" })}>
            <Layers /> Materials
          </Button>
        </div>
        <BorderBeam duration={8} />
      </section>
    </div>
  );
}

export function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mb-6">
      <div className="text-gradient text-xs font-semibold uppercase tracking-widest">{eyebrow}</div>
      <h2 className="mt-1.5 text-2xl font-semibold tracking-tight">{title}</h2>
      {text ? <p className="mt-1.5 text-muted-foreground">{text}</p> : null}
    </div>
  );
}

export function ComponentsIndex({ go }: { go: Go }) {
  return (
    <div>
      <SectionHead eyebrow="Library" title="All components" text={`${components.length} components in ${categories.length} categories. Every one follows the theme and the material.`} />
      <div className="grid gap-12">
        {categories.map((c) => (
          <section key={c.name} aria-labelledby={`cat-${c.name}`}>
            <h2 id={`cat-${c.name}`} className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <span className="grid size-7 place-items-center rounded-lg bg-gradient text-gradient-foreground [&_svg]:size-3.5">{categoryIcons[c.name]}</span>
              {c.name}
              <span className="text-muted-foreground">{c.items.length}</span>
            </h2>
            <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {c.items.map((i) => (
                <Card
                  key={i.name}
                  interactive
                  role="button"
                  tabIndex={0}
                  aria-label={i.title}
                  onClick={() => go({ page: "component", name: i.name })}
                  onKeyDown={(e) => e.key === "Enter" && go({ page: "component", name: i.name })}
                  className="overflow-hidden"
                >
                  <DemoThumb name={i.name} />
                  <div className="border-t border-border p-4">
                    <div className="flex items-center gap-2 font-medium">
                      {i.title}
                      {i.platforms.includes("native") ? <Smartphone className="size-3.5 text-muted-foreground" /> : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{i.description}</p>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function TemplatesIndex({ go }: { go: Go }) {
  return (
    <div>
      <SectionHead eyebrow="Templates" title="Whole screens, ready to copy" text="Web pages render live; Expo screens show their source." />
      <div className="grid gap-4 @2xl:grid-cols-2">
        {templates.map((t) => (
          <Card
            key={`${t.platform}-${t.name}`}
            interactive
            role="button"
            tabIndex={0}
            onClick={() => go({ page: "template", name: t.name, platform: t.platform })}
            onKeyDown={(e) => e.key === "Enter" && go({ page: "template", name: t.name, platform: t.platform })}
            className="p-5"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient text-gradient-foreground">
                {t.platform === "web" ? <Monitor className="size-4" /> : <Smartphone className="size-4" />}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-medium">
                  {t.title}
                  <Badge variant="outline" size="sm">{t.platform === "web" ? "Next.js" : "Expo"}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function TemplateSource({ platform, name }: { platform: Platform; name: string }) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadItem(platform, name).then((i) => live && setCode(i?.files[0]?.content ?? ""));
    return () => {
      live = false;
    };
  }, [platform, name]);
  return code === null ? <Skeleton className="h-64 w-full" /> : <CodeBlock code={code} title={`${name}.tsx`} maxHeight="40rem" />;
}

export function TemplatePage({ name, platform }: { name: string; platform: Platform }) {
  const entry = templates.find((t) => t.name === name && t.platform === platform);
  const Live = platform === "web" ? webTemplates[name] : undefined;
  const [view, setView] = useState(Live ? "preview" : "code");
  if (!entry) return null;
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-gradient text-xs font-semibold uppercase tracking-widest">{platform === "web" ? "Next.js template" : "Expo template"}</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{entry.title}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{entry.description}</p>
        </div>
        {Live ? (
          <SegmentedControl
            aria-label="Preview or code"
            value={view}
            onValueChange={setView}
            options={[
              { value: "preview", label: "Preview" },
              { value: "code", label: "Code" },
            ]}
          />
        ) : null}
      </div>
      <Command className="mb-6">{`npx native-kit add ${name}${platform === "native" ? " --platform native" : ""}`}</Command>
      {Live && view === "preview" ? (
        <div className="nk-frame overflow-hidden rounded-2xl border border-border shadow-xl">
          <div className="h-[600px] overflow-y-auto">
            <Live className="min-h-full" />
          </div>
        </div>
      ) : (
        <TemplateSource platform={platform} name={name} />
      )}
    </div>
  );
}
