import { Bold, Copy, Share2 } from "lucide-react";
import { Button } from "../../kit/button";
import { Tooltip } from "../../kit/tooltip";

export default function TooltipVariants() {
  return (
    <div className="flex gap-3">
      <Tooltip content="Bold (⌘B)">
        <Button size="icon" variant="outline" aria-label="Bold">
          <Bold />
        </Button>
      </Tooltip>
      <Tooltip content="Copied to the clipboard" variant="glass" side="bottom">
        <Button size="icon" variant="outline" aria-label="Copy">
          <Copy />
        </Button>
      </Tooltip>
      <Tooltip content="Share with your team" variant="gradient" side="right">
        <Button size="icon" variant="outline" aria-label="Share">
          <Share2 />
        </Button>
      </Tooltip>
    </div>
  );
}
