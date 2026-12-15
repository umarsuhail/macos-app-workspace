import { Separator } from "../../kit/separator";

export default function SeparatorDemo() {
  return (
    <div className="w-full max-w-sm">
      <p className="text-sm font-medium">native-kit</p>
      <p className="mt-1 text-sm text-muted-foreground">Components for Next.js and Expo.</p>
      <Separator className="my-4" />
      <div className="flex h-5 items-center gap-4 text-sm">
        <span>Docs</span>
        <Separator orientation="vertical" />
        <span>Themes</span>
        <Separator orientation="vertical" />
        <span>CLI</span>
      </div>
    </div>
  );
}
