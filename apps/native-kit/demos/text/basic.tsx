import { Text } from "../../kit/text";

export default function TextDemo() {
  return (
    <div className="grid max-w-md gap-2">
      <Text variant="h2">The quick brown fox</Text>
      <Text variant="lead">A short lead paragraph that introduces the page.</Text>
      <Text>Body text reads comfortably at this size and line height.</Text>
      <Text variant="muted">Muted text for hints and metadata.</Text>
    </div>
  );
}
