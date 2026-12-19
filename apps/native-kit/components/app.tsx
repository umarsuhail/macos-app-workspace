"use client";
import {
  Blocks, Boxes, Download, Droplets, LayoutGrid, LayoutTemplate, Layers, Menu, Monitor, Palette, Search, Smartphone, Sparkles, Terminal, Wand2, X,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Badge } from "../kit/badge";
import { Breadcrumb } from "../kit/breadcrumb";
import { CommandDialog, type CommandGroup } from "../kit/command";
import { Kbd } from "../kit/kbd";
import { SegmentedControl } from "../kit/segmented-control";
import { ThemeProvider, useTheme } from "../kit/theme";
import { themes, type Material, type ThemeName } from "../kit/themes";
import { ToastProvider } from "../kit/toast";
import { cn } from "../kit/utils";
import { ComponentPage } from "./component-page";
import { CliPage, GradientsPage, InstallPage, MaterialsPage, ThemesPage } from "./guides";
import { ThemeBuilderPage } from "./theme-builder-page";
import { ComponentsIndex, OverviewPage, TemplatePage, TemplatesIndex } from "./overview";
import { categories, components, templates, type Platform } from "./registry";
import { ThemeMenu } from "./theme-menu";

export type Route =
  | { page: "overview" | "install" | "themes" | "builder" | "gradients" | "materials" | "cli" | "components" | "templates" }
  | { page: "component"; name: string }
  | { page: "template"; name: string; platform: Platform };
export type Go = (r: Route) => void;

const GUIDES = [
  { page: "overview", label: "Overview", icon: Sparkles },
  { page: "install", label: "Installation", icon: Download },
  { page: "themes", label: "Themes", icon: Palette },
  { page: "builder", label: "Theme builder", icon: Wand2 },
  { page: "gradients", label: "Gradients", icon: Droplets },
  { page: "materials", label: "Materials", icon: Layers },
  { page: "cli", label: "CLI", icon: Terminal },
] as const;

/** native-kit explorer: browse, preview and copy the component kit. */
export function NativeKitApp() {
  const ref = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    <ThemeProvider target={ref} storageKey="nk-explorer-theme" defaultTheme="nebula" defaultMaterial="solid">
      <div
        ref={ref}
        className="nk-root nk-app"
        data-theme="nebula"
        data-material="solid"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
            // Ours while the app has focus; preventDefault tells the desktop not to open its launcher
            e.preventDefault();
            setSearchOpen(true);
          }
        }}
        onPointerDown={(e) => {
          // Clicking empty space keeps keyboard focus in the app, so ⌘K opens its search
          const t = e.target as HTMLElement;
          if (!t.closest("button, a, input, textarea, select, [tabindex], [contenteditable]")) e.currentTarget.focus({ preventScroll: true });
        }}
      >
        <ToastProvider>
          <Shell searchOpen={searchOpen} setSearchOpen={setSearchOpen} />
        </ToastProvider>
      </div>
    </ThemeProvider>
  );
}

function sameRoute(a: Route, b: Route) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function routeTitle(r: Route) {
  if (r.page === "component") return components.find((c) => c.name === r.name)?.title ?? r.name;
  if (r.page === "template") return templates.find((t) => t.name === r.name)?.title ?? r.name;
  if (r.page === "components") return "Components";
  if (r.page === "templates") return "Templates";
  return GUIDES.find((g) => g.page === r.page)?.label ?? "";
}

function Shell({ searchOpen, setSearchOpen }: { searchOpen: boolean; setSearchOpen: (open: boolean) => void }) {
  const [route, setRoute] = useState<Route>({ page: "overview" });
  const [navOpen, setNavOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const { material, setMaterial, setTheme } = useTheme();

  const go = useCallback<Go>((r) => {
    setRoute(r);
    setNavOpen(false);
    main.current?.scrollTo({ top: 0 });
  }, []);

  const groups = useMemo<CommandGroup[]>(
    () => [
      { heading: "Guides", items: GUIDES.map((g) => ({ id: g.page, label: g.label, icon: <g.icon />, onSelect: () => go({ page: g.page }) })) },
      ...categories.map((c) => ({
        heading: c.name,
        items: c.items.map((i) => ({
          id: i.name,
          label: i.title,
          description: i.description,
          keywords: [c.name],
          icon: <Blocks />,
          onSelect: () => go({ page: "component", name: i.name }),
        })),
      })),
      {
        heading: "Templates",
        items: templates.map((t) => ({
          id: `${t.platform}-${t.name}`,
          label: t.title,
          icon: t.platform === "web" ? <Monitor /> : <Smartphone />,
          onSelect: () => go({ page: "template", name: t.name, platform: t.platform }),
        })),
      },
      {
        heading: "Themes",
        items: (Object.keys(themes) as ThemeName[]).map((n) => ({
          id: `theme-${n}`,
          label: `Theme: ${n[0].toUpperCase()}${n.slice(1)}`,
          keywords: ["theme", themes[n].kind],
          icon: <Palette />,
          onSelect: () => setTheme(n),
        })),
      },
    ],
    [go, setTheme]
  );

  const current = route.page === "component" ? components.find((c) => c.name === route.name) : undefined;
  const crumbs = [
    { label: "native-kit" },
    ...(current ? [{ label: current.category }] : route.page === "template" ? [{ label: "Templates" }] : []),
    { label: routeTitle(route) },
  ];

  return (
    <div className="nk-shell">
      <aside
        aria-label="native-kit navigation"
        className={cn("nk-nav z-30 flex-col overflow-hidden border-r border-border surface", navOpen ? "flex shadow-2xl" : "hidden @[52rem]:flex")}
      >
        <div className="flex items-center gap-2.5 px-4 pb-3 pt-4">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient text-gradient-foreground glow-sm">
            <Boxes className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold leading-tight">
              native-kit <Badge variant="soft" size="sm">2.0</Badge>
            </div>
            <div className="text-xs text-muted-foreground">Next.js · Expo</div>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent @[52rem]:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-border surface-control px-2.5 text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
          >
            <Search className="size-4" />
            <span className="flex-1 text-left">Search…</span>
            <Kbd size="sm">⌘K</Kbd>
          </button>
        </div>
        <nav aria-label="Pages" className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <NavGroup title="Get started">
            {GUIDES.map((g) => (
              <NavItem key={g.page} active={sameRoute(route, { page: g.page })} onClick={() => go({ page: g.page })}>
                <g.icon className="size-4 opacity-80" /> {g.label}
              </NavItem>
            ))}
            <NavItem active={route.page === "components"} onClick={() => go({ page: "components" })}>
              <LayoutGrid className="size-4 opacity-80" /> All components
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{components.length}</span>
            </NavItem>
            <NavItem active={route.page === "templates"} onClick={() => go({ page: "templates" })}>
              <LayoutTemplate className="size-4 opacity-80" /> Templates
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{templates.length}</span>
            </NavItem>
          </NavGroup>
          {categories.map((c) => (
            <NavGroup key={c.name} title={c.name}>
              {c.items.map((i) => (
                <NavItem key={i.name} active={sameRoute(route, { page: "component", name: i.name })} onClick={() => go({ page: "component", name: i.name })}>
                  {i.title}
                  {!i.platforms.includes("native") ? null : (
                    <span className="ml-auto text-muted-foreground" title="Also on Expo">
                      <Smartphone className="size-3" />
                    </span>
                  )}
                </NavItem>
              ))}
            </NavGroup>
          ))}
        </nav>
      </aside>

      <div className="relative flex min-h-0 min-w-0 flex-col">
        <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border surface px-4">
          <button type="button" aria-label="Open menu" onClick={() => setNavOpen(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent @[52rem]:hidden">
            <Menu className="size-4" />
          </button>
          <Breadcrumb items={crumbs} className="min-w-0 flex-1 truncate" />
          <button
            type="button"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent @[52rem]:hidden"
          >
            <Search className="size-4" />
          </button>
          <SegmentedControl
            aria-label="Material"
            size="sm"
            value={material}
            onValueChange={(v) => setMaterial(v as Material)}
            className="hidden @4xl:inline-flex"
            options={[
              { value: "solid", label: "Solid" },
              { value: "glass", label: "Glass" },
              { value: "frosted", label: "Frosted" },
            ]}
          />
          <ThemeMenu />
        </header>
        <main ref={main} className="relative isolate min-h-0 flex-1 overflow-y-auto">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-mesh opacity-70 [mask-image:linear-gradient(to_bottom,#000,transparent)]" />
          <div className={cn("mx-auto w-full px-5 py-8 @2xl:px-10", route.page === "template" ? "max-w-6xl" : "max-w-5xl")}>
            <Page route={route} go={go} />
          </div>
        </main>
      </div>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} groups={groups} placeholder="Search components, guides, themes…" />
    </div>
  );
}

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5 first:mt-1">
      <div className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{title}</div>
      <ul className="grid gap-px">{children}</ul>
    </div>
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
          "relative flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
          active ? "bg-accent font-medium text-accent-foreground" : "text-foreground/75 hover:bg-accent/60 hover:text-foreground"
        )}
      >
        {active ? <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gradient [--gradient-angle:180deg]" /> : null}
        {children}
      </button>
    </li>
  );
}

function Page({ route, go }: { route: Route; go: Go }) {
  switch (route.page) {
    case "overview":
      return <OverviewPage go={go} />;
    case "install":
      return <InstallPage />;
    case "themes":
      return <ThemesPage />;
    case "builder":
      return <ThemeBuilderPage />;
    case "gradients":
      return <GradientsPage />;
    case "materials":
      return <MaterialsPage />;
    case "cli":
      return <CliPage />;
    case "components":
      return <ComponentsIndex go={go} />;
    case "templates":
      return <TemplatesIndex go={go} />;
    case "component":
      return <ComponentPage key={route.name} name={route.name} go={go} />;
    case "template":
      return <TemplatePage key={route.platform + route.name} name={route.name} platform={route.platform} />;
  }
}
