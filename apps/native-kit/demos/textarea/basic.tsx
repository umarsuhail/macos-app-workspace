import { Label } from "../../kit/label";
import { Textarea } from "../../kit/textarea";

export default function TextareaDemo() {
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Label htmlFor="msg">Message</Label>
      <Textarea id="msg" placeholder="Tell us what you think…" rows={4} />
    </div>
  );
}
