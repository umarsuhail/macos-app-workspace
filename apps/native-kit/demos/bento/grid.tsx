import { Command, Layers, Palette, Sparkles, Zap } from "lucide-react";
import { DotPattern, GradientMesh, GridPattern } from "../../kit/backgrounds";
import { BentoCard, BentoGrid } from "../../kit/bento";
import { buttonVariants } from "../../kit/button";

export default function BentoDemo() {
  return (
    <BentoGrid className="w-full">
      <BentoCard
        className="@2xl:col-span-2"
        variant="glow"
        icon={<Palette />}
        title="Sixteen themes"
        description="Classic and gradient palettes. Switch at runtime; every component follows."
        background={<GradientMesh />}
        cta={<a href="#" className={buttonVariants({ variant: "gradient", size: "sm", pill: true })}>Browse themes</a>}
      />
      <BentoCard icon={<Layers />} title="Glass materials" description="Solid, glass and frosted surfaces." background={<DotPattern />} />
      <BentoCard icon={<Command />} title="⌘K palette" description="Fuzzy search with keyboard control." background={<GridPattern size={24} />} />
      <BentoCard className="@2xl:col-span-2" variant="soft" icon={<Sparkles />} title="Effects that feel premium" description="Border beams, tilt, shine, meteors and number tickers." />
      <BentoCard className="@5xl:col-span-3" variant="gradient" icon={<Zap />} title="Copy-in, not npm-in" description="The CLI copies source into your app. You own every line." />
    </BentoGrid>
  );
}
