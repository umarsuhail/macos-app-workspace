"use client";
import { ArrowLeft, ArrowRight, Monitor, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../kit/accordion";
import { Badge } from "../kit/badge";
import { SegmentedControl } from "../kit/segmented-control";
import { Skeleton } from "../kit/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../kit/table";
import { docs } from "../demos/manifest";
import { examples } from "../examples";
import type { Go } from "./app";
import { CodeBlock, Command } from "./code";
import { DemoBlock, DemoCanvas } from "./demos";
import { MotionPlayground } from "./motion";
import { components, loadItem, orderedComponents, type Platform, type RegistryItem } from "./registry";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-6">
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Source({ platform, name }: { platform: Platform; name: string }) {
  const [item, setItem] = useState<RegistryItem | null | undefined>(undefined);
  const [file, setFile] = useState(0);
  useEffect(() => {
    let live = true;
    loadItem(platform, name).then((i) => live && setItem(i));
    return () => {
      live = false;
    };
  }, [platform, name]);
  if (item === undefined) return <Skeleton className="h-40 w-full" />;
  if (!item) return <p className="text-sm text-muted-foreground">Not available for this platform.</p>;
  const current = item.files[file];
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        Also needs the core files (added by <code className="font-mono text-foreground">init</code>)
        {item.dependencies.length ? ` and ${item.dependencies.join(", ")}` : ""}
        {item.registryDependencies.filter((d) => d !== "core").length
          ? `, plus ${item.registryDependencies.filter((d) => d !== "core").join(", ")}`
          : ""}
        .
      </p>
      {item.files.length > 1 ? (
        <div role="tablist" aria-label="Files" className="flex flex-wrap gap-1">
          {item.files.map((f, i) => (
            <button
              key={f.path}
              type="button"
              role="tab"
              aria-selected={i === file}
              onClick={() => setFile(i)}
              className={i === file ? "rounded-md bg-accent px-2 py-1 font-mono text-xs" : "rounded-md px-2 py-1 font-mono text-xs text-muted-foreground hover:text-foreground"}
            >
              {f.path}
            </button>
          ))}
        </div>
      ) : null}
      {current ? <CodeBlock code={current.content} title={`components/ui/${current.path}`} /> : null}
    </div>
  );
}

export function ComponentPage({ name, go }: { name: string; go: Go }) {
  const entry = components.find((c) => c.name === name);
  const doc = docs[name];
  const motion = entry?.category === "Animation";
  const web = entry?.platforms.includes("web");
  const native = entry?.platforms.includes("native");
  const [platform, setPlatform] = useState<Platform>(web ? "web" : "native");
  if (!entry) return null;

  const i = orderedComponents.findIndex((c) => c.name === name);
  const prev = orderedComponents[i - 1];
  const next = orderedComponents[i + 1];
  const toc = [
    ...(web && doc ? doc.demos.map((d) => ({ id: `demo-${d.id}`, label: d.title })) : []),
    { id: "install", label: "Installation" },
    ...(doc?.api?.length ? [{ id: "api", label: "API" }] : []),
    { id: "source", label: "Source" },
  ];

  return (
    <div className="grid gap-10 @[72rem]:grid-cols-[minmax(0,1fr)_12rem]">
      <article className="min-w-0">
        <header>
          <div className="text-gradient text-xs font-semibold uppercase tracking-widest">{entry.category}</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight @2xl:text-4xl">{entry.title}</h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground">{entry.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {web ? (
              <Badge variant="soft" size="lg">
                <Monitor /> Next.js
              </Badge>
            ) : null}
            {native ? (
              <Badge variant="soft" size="lg">
                <Smartphone /> Expo
              </Badge>
            ) : null}
            {motion ? <Badge variant="gradient" size="lg">Powered by Dotmotion</Badge> : null}
            <Command className="ml-auto min-w-0 max-w-full flex-1 @2xl:max-w-80">{`npx native-kit add ${name}`}</Command>
          </div>
        </header>

        <div className="mt-10 grid gap-12">
          {motion ? (
            <MotionPlayground name={name} />
          ) : web && doc ? (
            doc.demos.map((d) => <DemoBlock key={d.id} name={name} meta={d} />)
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border">
              <DemoCanvas demo="" canvas="grid" />
            </div>
          )}
        </div>

        <Section id="install" title="Installation">
          <div className="grid gap-3">
            <Command>{`npx native-kit add ${name}`}</Command>
            <p className="text-sm text-muted-foreground">
              The CLI sees whether your app is Next.js or Expo, copies the right version into <code className="font-mono text-foreground">components/ui</code> and
              installs what it needs.{!native ? " This one is for the web." : ""}
            </p>
          </div>
        </Section>

        {doc?.api?.length ? (
          <Section id="api" title="API">
            <div className="grid gap-6">
              {doc.api.map((part) => (
                <div key={part.name}>
                  <h3 className="mb-2 font-mono text-sm font-semibold">{part.name}</h3>
                  <Table variant="bordered" className="min-w-[36rem]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-48">Prop</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="w-28">Default</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {part.props.map(([prop, type, def, desc]) => (
                        <TableRow key={prop}>
                          <TableCell className="align-top font-mono text-xs font-semibold text-foreground">{prop}</TableCell>
                          <TableCell className="align-top">
                            <code className="font-mono text-xs text-gradient-from">{type}</code>
                            <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
                          </TableCell>
                          <TableCell className="align-top font-mono text-xs text-muted-foreground">{def}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        <Section id="source" title="Source">
          {web && native ? (
            <SegmentedControl
              aria-label="Platform"
              size="sm"
              className="mb-4"
              value={platform}
              onValueChange={(v) => setPlatform(v as Platform)}
              options={[
                { value: "web", label: "Next.js", icon: <Monitor /> },
                { value: "native", label: "Expo", icon: <Smartphone /> },
              ]}
            />
          ) : null}
          <Accordion variant="separated" defaultValue={[]}>
            <AccordionItem value="src">
              <AccordionTrigger>Copy the source by hand</AccordionTrigger>
              <AccordionContent>
                <Source key={platform} platform={platform} name={name} />
              </AccordionContent>
            </AccordionItem>
            {examples[name]?.native && platform === "native" ? (
              <AccordionItem value="usage">
                <AccordionTrigger>Usage on mobile</AccordionTrigger>
                <AccordionContent>
                  <CodeBlock code={examples[name].native!} title={`${name}.tsx`} />
                </AccordionContent>
              </AccordionItem>
            ) : null}
          </Accordion>
        </Section>

        <nav aria-label="More components" className="mt-16 grid gap-3 border-t border-border pt-6 @2xl:grid-cols-2">
          {prev ? (
            <button
              type="button"
              onClick={() => go({ page: "component", name: prev.name })}
              className="group flex cursor-pointer flex-col items-start rounded-xl border border-border p-4 text-left transition-colors hover:bg-accent/50"
            >
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-0.5" /> Previous
              </span>
              <span className="mt-1 font-medium">{prev.title}</span>
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button
              type="button"
              onClick={() => go({ page: "component", name: next.name })}
              className="group flex cursor-pointer flex-col items-end rounded-xl border border-border p-4 text-right transition-colors hover:bg-accent/50"
            >
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                Next <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-1 font-medium">{next.title}</span>
            </button>
          ) : null}
        </nav>
      </article>

      <aside aria-label="On this page" className="hidden @[72rem]:block">
        <div className="sticky top-0 grid gap-1 text-sm">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</div>
          {toc.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={(e) => e.currentTarget.closest("main")?.querySelector(`#${t.id}`)?.scrollIntoView({ behavior: "smooth" })}
              className="cursor-pointer rounded-md px-2 py-1 text-left text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {t.label}
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
