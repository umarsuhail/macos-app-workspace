import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { appModules } from "@/lib/apps.generated";
import { appName } from "@/lib/app-name";
import StandaloneApp from "./standalone-app";

// Runs any app from /apps on its own, outside the desktop: /apps/<id>
const find = (id: string) => appModules.find(app => app.id === id);

export const dynamicParams = false;
export function generateStaticParams() {
  return appModules.map(app => ({ id: app.id }));
}

export async function generateMetadata({ params }: PageProps<"/apps/[id]">): Promise<Metadata> {
  const app = find((await params).id);
  if (!app) return {};
  return {
    title: appName(app),
    description: app.layout?.metadata?.description,
    ...(app.icon ? { icons: { icon: app.icon } } : {}),
  };
}

export default async function Page({ params }: PageProps<"/apps/[id]">) {
  const { id } = await params;
  if (!find(id)) notFound();
  return <StandaloneApp id={id} />;
}
