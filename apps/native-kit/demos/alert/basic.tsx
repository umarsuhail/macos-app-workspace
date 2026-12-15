import { Alert } from "../../kit/alert";

export default function AlertDemo() {
  return (
    <div className="grid w-full max-w-lg gap-3">
      <Alert title="Heads up" description="You can add components with the CLI." />
      <Alert variant="success" title="Deployed" description="Your site is live." />
      <Alert variant="destructive" title="Connection lost" description="Check your internet and try again." />
    </div>
  );
}
