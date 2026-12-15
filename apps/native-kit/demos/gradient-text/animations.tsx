import { GradientText } from "../../kit/gradient-text";

export default function GradientTextDemo() {
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <GradientText as="h2" className="text-4xl font-bold tracking-tight">Build anything</GradientText>
      <GradientText as="h2" animate="pan" className="text-4xl font-bold tracking-tight">beautifully</GradientText>
      <GradientText as="h2" animate="shine" className="text-4xl font-bold tracking-tight">in minutes</GradientText>
    </div>
  );
}
