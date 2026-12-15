import { Card, CardDescription, CardHeader, CardTitle } from "../../kit/card";
import { Spotlight } from "../../kit/spotlight";

export default function SpotlightDemo() {
  return (
    <Spotlight className="w-full max-w-sm rounded-xl">
      <Card material="glass">
        <CardHeader>
          <CardTitle>Move your cursor over me</CardTitle>
          <CardDescription>A soft light follows the pointer. Hidden on touch and with reduced motion.</CardDescription>
        </CardHeader>
      </Card>
    </Spotlight>
  );
}
