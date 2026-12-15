import { Badge } from "../../kit/badge";

export default function BadgeVariants() {
  return (
    <div className="flex max-w-xl flex-wrap justify-center gap-2">
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="soft">Soft</Badge>
      <Badge variant="gradient">Gradient</Badge>
      <Badge variant="shine">New</Badge>
      <Badge variant="gradient-outline">Beta</Badge>
      <Badge variant="glass">Glass</Badge>
      <Badge variant="success" dot="pulse">Live</Badge>
      <Badge variant="warning" dot>Degraded</Badge>
      <Badge variant="destructive" dot>Down</Badge>
      <Badge variant="info" size="lg">Large</Badge>
    </div>
  );
}
