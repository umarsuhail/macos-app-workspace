import { Progress } from "../../kit/progress";

export default function ProgressBars() {
  return (
    <div className="grid w-full max-w-md gap-5">
      <Progress value={32} aria-label="Default" />
      <Progress value={58} variant="gradient" aria-label="Gradient" />
      <Progress value={74} variant="glow" aria-label="Glow" />
      <Progress value={46} variant="striped" size="lg" aria-label="Striped" />
      <Progress variant="gradient" size="sm" aria-label="Loading" />
    </div>
  );
}
