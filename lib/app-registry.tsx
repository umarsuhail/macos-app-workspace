import { lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import type { Metadata } from "next";
import { appName } from "./app-name";
import { appModules } from "./apps.generated";

// Every folder in /apps with a page.tsx is an app (see scripts/generate-apps.mjs).
export type AppModule = {
  id: string;
  page: () => Promise<{ default: ComponentType }>;
  icon?: string;
  layout?: { default?: ComponentType<{ children: ReactNode }>; metadata?: Metadata };
};

export type AppDefinition = { id: string; name: string; description?: string; icon?: string; color: string; component: LazyExoticComponent<ComponentType> };

// Fallback tile colour for apps that ship without a favicon.ico.
function colorOf(id: string) { let hash = 0; for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0; return `hsl(${Math.abs(hash) % 360} 72% 58%)`; }

function definitionOf(app: AppModule): AppDefinition {
  const { id, page, icon, layout } = app;
  const component = lazy(async () => {
    const { default: Page } = await page();
    const Layout = layout?.default;
    return { default: Layout ? function LayoutPage() { return <Layout><Page/></Layout>; } : Page };
  });
  const description = layout?.metadata?.description ?? undefined;
  return { id, name: appName(app), description, icon, color: colorOf(id), component };
}

export const apps: AppDefinition[] = appModules.map(definitionOf).sort((a, b) => a.name.localeCompare(b.name));
export const appsById: Record<string, AppDefinition> = Object.fromEntries(apps.map(app => [app.id, app]));

export function AppIcon({ app }: { app: AppDefinition }) {
  return app.icon
    // eslint-disable-next-line @next/next/no-img-element -- tiny .ico assets; next/image can't optimise them
    ? <span className="tile"><img src={app.icon} alt="" draggable={false}/></span>
    : <span className="tile tile-fallback" style={{ background: app.color }}><b>{app.name.charAt(0)}</b></span>;
}
