"use client";
import { Code2, Eye } from "lucide-react";
import { lazy, Suspense, useState, type ComponentType } from "react";
import { Aurora } from "../kit/aurora";
import { DotPattern, GradientMesh } from "../kit/backgrounds";
import { SegmentedControl } from "../kit/segmented-control";
import { Skeleton } from "../kit/skeleton";
import { cn } from "../kit/utils";
import { demoLoaders, demoSources } from "../demos/_generated";
import { docs, type Canvas, type DemoMeta } from "../demos/manifest";
import { CodeBlock, CopyButton } from "./code";

/** Every demo, loaded on first render, by "<component>/<id>". */
const demoComponents: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(demoLoaders).map(([key, load]) => [key, lazy(load)])
);

/** A demo's source as it reads in your app. */
export function demoSource(key: string) {
  return (demoSources[key] ?? "").replaceAll('from "../../kit/', 'from "@/components/ui/').trim();
}

export function firstDemo(name: string): (DemoMeta & { key: string }) | null {
  const d = docs[name]?.demos[0];
  return d ? { ...d, key: `${name}/${d.id}` } : null;
}

/** A live demo on its canvas: dotted grid, aurora, gradient mesh or plain. */
export function DemoCanvas({ demo, canvas = "grid", className }: { demo: string; canvas?: Canvas; className?: string }) {
  const Demo = demoComponents[demo];
  return (
    <div className={cn("nk-frame relative isolate flex min-h-60 items-center justify-center overflow-hidden bg-background p-6 @2xl:p-10", className)}>
      {canvas === "grid" ? <DotPattern size={18} /> : null}
      {canvas === "aurora" ? <Aurora /> : null}
      {canvas === "mesh" ? <GradientMesh /> : null}
      <Suspense fallback={<Skeleton className="h-24 w-64" />}>{Demo ? <Demo /> : null}</Suspense>
    </div>
  );
}

/** A small, non-interactive live preview for cards. */
export function DemoThumb({ name }: { name: string }) {
  const d = firstDemo(name);
  if (!d) {
    // Animation components have a playground instead of demos
    return (
      <div aria-hidden="true" className="relative isolate flex h-36 items-center justify-center overflow-hidden bg-background">
        <GradientMesh />
        <span className="text-gradient text-lg font-semibold tracking-tight">Live in Dotmotion</span>
      </div>
    );
  }
  const Demo = d ? demoComponents[d.key] : undefined;
  return (
    <div aria-hidden="true" inert className="relative isolate flex h-36 items-center justify-center overflow-hidden bg-background">
      <DotPattern size={14} />
      <div className="nk-thumb flex w-[180%] shrink-0 items-center justify-center">
        <Suspense fallback={null}>{Demo ? <Demo /> : null}</Suspense>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}

/** One example: title, description, and a card that flips between preview and code. */
export function DemoBlock({ name, meta }: { name: string; meta: DemoMeta }) {
  const key = `${name}/${meta.id}`;
  const [view, setView] = useState("preview");
  const code = demoSource(key);
  return (
    <section id={`demo-${meta.id}`} className="scroll-mt-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold tracking-tight">{meta.title}</h3>
          {meta.description ? <p className="mt-0.5 text-sm text-muted-foreground">{meta.description}</p> : null}
        </div>
        <div className="flex items-center gap-1">
          <SegmentedControl
            aria-label={`${meta.title}: preview or code`}
            size="sm"
            value={view}
            onValueChange={setView}
            options={[
              { value: "preview", label: "Preview", icon: <Eye /> },
              { value: "code", label: "Code", icon: <Code2 /> },
            ]}
          />
          <CopyButton text={code} label="Copy code" className="size-8" />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border shadow-sm">
        {view === "preview" ? (
          <DemoCanvas demo={key} canvas={meta.canvas} />
        ) : (
          <CodeBlock code={code} title={`${meta.id}.tsx`} className="rounded-none border-0" />
        )}
      </div>
    </section>
  );
}
