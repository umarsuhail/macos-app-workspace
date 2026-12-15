import { Aurora } from "../../kit/aurora";
import { Card, CardDescription, CardHeader, CardTitle } from "../../kit/card";

export default function AuroraDemo() {
  return (
    <div className="relative isolate grid w-full place-items-center overflow-hidden rounded-xl p-10">
      <Aurora intensity="vivid" />
      <Card material="glass" className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Glass needs something to blur</CardTitle>
          <CardDescription>The colors behind this card are an Aurora, drifting slowly in theme colors.</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
