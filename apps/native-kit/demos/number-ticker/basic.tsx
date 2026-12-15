import { NumberTicker } from "../../kit/number-ticker";

export default function NumberTickerDemo() {
  return (
    <div className="grid grid-cols-3 gap-10 text-center">
      <div>
        <NumberTicker value={18420} className="text-4xl font-semibold tracking-tight" />
        <p className="text-sm text-muted-foreground">developers</p>
      </div>
      <div>
        <NumberTicker value={4.9} decimals={1} suffix="★" className="text-4xl font-semibold tracking-tight text-gradient" />
        <p className="text-sm text-muted-foreground">rating</p>
      </div>
      <div>
        <NumberTicker value={99.99} decimals={2} suffix="%" className="text-4xl font-semibold tracking-tight" />
        <p className="text-sm text-muted-foreground">uptime</p>
      </div>
    </div>
  );
}
