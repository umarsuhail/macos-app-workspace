import { LayoutGrid, List, Rows3 } from "lucide-react";
import { SegmentedControl } from "../../kit/segmented-control";

const ranges = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export default function SegmentedVariants() {
  return (
    <div className="grid justify-items-center gap-4">
      <SegmentedControl aria-label="Range" defaultValue="week" options={ranges} />
      <SegmentedControl aria-label="Range" defaultValue="month" options={ranges} variant="gradient" />
      <SegmentedControl aria-label="Range" defaultValue="day" options={ranges} variant="glass" />
      <SegmentedControl
        aria-label="View"
        defaultValue="grid"
        variant="outline"
        size="sm"
        options={[
          { value: "grid", icon: <LayoutGrid />, "aria-label": "Grid" },
          { value: "list", icon: <List />, "aria-label": "List" },
          { value: "rows", icon: <Rows3 />, "aria-label": "Rows" },
        ]}
      />
    </div>
  );
}
