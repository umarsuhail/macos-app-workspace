import { Button } from "../../kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, type CardVariant } from "../../kit/card";

const variants: CardVariant[] = ["default", "elevated", "soft", "outline", "gradient", "glow"];

export default function CardVariants() {
  return (
    <div className="grid w-full gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      {variants.map((v) => (
        <Card key={v} variant={v}>
          <CardHeader>
            <CardTitle className="capitalize">{v}</CardTitle>
            <CardDescription>variant=&quot;{v}&quot;</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Cards follow the theme and the material.</CardContent>
          <CardFooter>
            <Button size="sm" variant={v === "glow" || v === "gradient" ? "gradient" : "outline"}>Open</Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
