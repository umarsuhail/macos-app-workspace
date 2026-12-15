import { ProgressRing } from "../../kit/progress";

export default function ProgressRings() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <ProgressRing value={24} size={56} aria-label="Storage" />
      <ProgressRing value={68} aria-label="Goal" />
      <ProgressRing value={92} size={96} thickness={9} aria-label="Score">
        <span className="grid text-center leading-tight">
          <span className="text-xl font-semibold">92</span>
          <span className="text-[10px] font-medium text-muted-foreground">SCORE</span>
        </span>
      </ProgressRing>
      <ProgressRing value={45} variant="default" aria-label="Upload" />
    </div>
  );
}
