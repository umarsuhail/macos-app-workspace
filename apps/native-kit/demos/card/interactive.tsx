import { ArrowUpRight, Layers, Palette, Zap } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "../../kit/card";

const items = [
  { icon: <Palette />, title: "16 themes", text: "Classic and gradient palettes." },
  { icon: <Layers />, title: "3 materials", text: "Solid, glass and frosted." },
  { icon: <Zap />, title: "Copy-in", text: "You own every line." },
];

export default function CardInteractive() {
  return (
    <div className="grid w-full gap-4 @2xl:grid-cols-3">
      {items.map((i) => (
        <Card key={i.title} interactive variant="gradient" tabIndex={0} className="group">
          <CardHeader>
            <span className="mb-2 flex size-9 items-center justify-center rounded-lg bg-gradient text-gradient-foreground [&_svg]:size-4">{i.icon}</span>
            <CardTitle className="flex items-center justify-between text-base">
              {i.title}
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </CardTitle>
            <CardDescription>{i.text}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
