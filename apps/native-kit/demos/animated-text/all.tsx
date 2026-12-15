import { TextReveal, Typewriter, WordRotate } from "../../kit/animated-text";

export default function AnimatedTextDemo() {
  return (
    <div className="grid max-w-xl justify-items-center gap-6 text-center">
      <p className="text-3xl font-semibold tracking-tight">
        We help you <Typewriter words={["design", "build", "ship", "grow"]} className="text-gradient" />
      </p>
      <TextReveal
        as="h3"
        text="Every word rises into place as it scrolls into view"
        className="text-2xl font-semibold tracking-tight"
        wordClassName={(w) => (w === "rises" ? "text-gradient" : undefined)}
      />
      <p className="text-xl text-muted-foreground">
        Made for teams that move <WordRotate words={["faster", "together", "boldly"]} className="font-semibold text-foreground" />
      </p>
    </div>
  );
}
