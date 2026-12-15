import { BorderBeam } from "../../kit/border-beam";
import { Button } from "../../kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../../kit/card";
import { Input } from "../../kit/input";

export default function BorderBeamDemo() {
  return (
    <Card className="relative w-full max-w-sm overflow-hidden" variant="elevated">
      <CardHeader>
        <CardTitle>Join the beta</CardTitle>
        <CardDescription>Be first to try gradient themes.</CardDescription>
      </CardHeader>
      <CardContent>
        <Input placeholder="you@company.com" aria-label="Email" />
      </CardContent>
      <CardFooter>
        <Button variant="gradient" className="w-full">Request access</Button>
      </CardFooter>
      <BorderBeam />
      <BorderBeam delay={3} />
    </Card>
  );
}
