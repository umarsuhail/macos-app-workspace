import { Kbd, KbdGroup } from "../../kit/kbd";

export default function KbdDemo() {
  return (
    <div className="grid justify-items-center gap-4 text-sm text-muted-foreground">
      <p className="flex items-center gap-2">
        Open the palette with <KbdGroup keys={["⌘", "K"]} />
      </p>
      <p className="flex items-center gap-2">
        Save with <Kbd variant="outline">Ctrl</Kbd> + <Kbd variant="outline">S</Kbd>
      </p>
      <p className="flex items-center gap-2">
        Glass keys <KbdGroup keys={["⇧", "⌥", "P"]} variant="glass" />
      </p>
    </div>
  );
}
