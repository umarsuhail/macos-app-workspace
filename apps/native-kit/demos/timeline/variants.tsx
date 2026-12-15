import { GitCommit, Rocket, ShieldCheck } from "lucide-react";
import { Timeline } from "../../kit/timeline";

export default function TimelineDemo() {
  return (
    <div className="grid w-full max-w-3xl gap-10 @2xl:grid-cols-2">
      <Timeline
        variant="gradient"
        items={[
          { title: "Order placed", time: "9:41", description: "We've got it." },
          { title: "Packed", time: "11:02" },
          { title: "Out for delivery", time: "14:30", description: "Arriving by 6 pm" },
          { title: "Delivered", time: "—", tone: "default" },
        ]}
      />
      <Timeline
        variant="cards"
        items={[
          { title: "Deployed to production", time: "2m ago", icon: <Rocket />, tone: "gradient" },
          { title: "Checks passed", time: "5m ago", icon: <ShieldCheck />, description: "142 tests, 0 failures" },
          { title: "Merged #482", time: "8m ago", icon: <GitCommit /> },
        ]}
      />
    </div>
  );
}
