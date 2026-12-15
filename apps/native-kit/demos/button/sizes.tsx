import { Plus } from "lucide-react";
import { Button } from "../../kit/button";

export default function ButtonSizes() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
      <Button size="xl" variant="gradient">Extra large</Button>
      <Button size="icon-sm" variant="outline" aria-label="Add">
        <Plus />
      </Button>
      <Button size="icon" variant="soft" aria-label="Add">
        <Plus />
      </Button>
      <Button size="icon-lg" variant="glow" pill aria-label="Add">
        <Plus />
      </Button>
    </div>
  );
}
