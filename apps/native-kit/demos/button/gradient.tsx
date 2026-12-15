import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "../../kit/button";

export default function ButtonGradient() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <Button variant="gradient">
        Get started <ArrowRight />
      </Button>
      <Button variant="glow" pill>
        <Sparkles /> Upgrade to Pro
      </Button>
      <Button variant="shine">Claim offer</Button>
      <Button variant="gradient-outline" pill>
        Book a demo
      </Button>
    </div>
  );
}
