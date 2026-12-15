import { Input } from "../../kit/input";

export default function InputVariants() {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Input placeholder="Default" aria-label="Default" />
      <Input variant="filled" placeholder="Filled" aria-label="Filled" />
      <Input variant="underline" placeholder="Underline" aria-label="Underline" />
      <Input variant="glass" placeholder="Glass" aria-label="Glass" />
      <Input error defaultValue="not-an-email" aria-label="With error" />
    </div>
  );
}
