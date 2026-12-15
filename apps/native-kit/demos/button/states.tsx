import { Download } from "lucide-react";
import { Button } from "../../kit/button";

export default function ButtonStates() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button variant="outline">
        <Download /> Download
      </Button>
      <Button loading>Saving</Button>
      <Button variant="gradient" loading>
        Deploying
      </Button>
      <Button disabled>Disabled</Button>
    </div>
  );
}
