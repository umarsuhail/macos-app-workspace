import { Spinner } from "../../kit/spinner";

const variants = ["ring", "gradient", "dots", "bars", "pulse", "orbit"] as const;

export default function SpinnerDemo() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-8">
      {variants.map((v) => (
        <div key={v} className="grid justify-items-center gap-2">
          <Spinner variant={v} size="lg" />
          <span className="text-xs text-muted-foreground">{v}</span>
        </div>
      ))}
    </div>
  );
}
