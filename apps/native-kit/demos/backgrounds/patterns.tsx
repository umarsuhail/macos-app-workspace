import { DotPattern, GradientMesh, GridPattern, Meteors, Noise } from "../../kit/backgrounds";

const tiles = [
  { name: "GridPattern", bg: <GridPattern size={24} /> },
  { name: "DotPattern", bg: <DotPattern size={16} /> },
  { name: "GradientMesh + Noise", bg: (<><GradientMesh /><Noise /></>) },
  { name: "Meteors", bg: <Meteors count={10} /> },
];

export default function BackgroundsDemo() {
  return (
    <div className="grid w-full gap-4 @2xl:grid-cols-2">
      {tiles.map((t) => (
        <div key={t.name} className="relative isolate flex h-40 items-end overflow-hidden rounded-xl border border-border bg-background p-4">
          {t.bg}
          <span className="font-mono text-xs text-muted-foreground">{t.name}</span>
        </div>
      ))}
    </div>
  );
}
