import { Activity, DollarSign, Users } from "lucide-react";
import { NumberTicker } from "../../kit/number-ticker";
import { Stat } from "../../kit/stat";

export default function StatGrid() {
  return (
    <div className="grid w-full gap-4 @2xl:grid-cols-3">
      <Stat
        label="Revenue"
        icon={<DollarSign />}
        value={<NumberTicker value={48210} format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />}
        delta={12.4}
        deltaLabel="vs last month"
        data={[12, 18, 14, 22, 19, 27, 31, 29, 36]}
        variant="gradient"
      />
      <Stat label="Active users" icon={<Users />} value={<NumberTicker value={18420} />} delta={8.1} data={[8, 9, 7, 11, 13, 12, 15, 17, 16]} />
      <Stat label="Error rate" icon={<Activity />} value="0.42%" delta={-3.2} data={[9, 7, 8, 6, 7, 5, 4, 5, 3]} variant="soft" />
    </div>
  );
}
