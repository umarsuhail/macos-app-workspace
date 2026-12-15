import { Badge } from "../../kit/badge";
import { Tilt } from "../../kit/tilt";

export default function TiltDemo() {
  return (
    <Tilt className="rounded-2xl" max={12}>
      <div className="relative isolate flex h-52 w-80 flex-col justify-between overflow-hidden rounded-2xl bg-gradient p-6 text-gradient-foreground shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold tracking-wide">NATIVE · KIT</span>
          <Badge variant="glass" className="text-gradient-foreground">Pro</Badge>
        </div>
        <div>
          <p className="font-mono text-lg tracking-[0.2em]">4242 4242 4242 4242</p>
          <p className="mt-1 text-xs opacity-80">SARA ALI · 12/29</p>
        </div>
      </div>
    </Tilt>
  );
}
