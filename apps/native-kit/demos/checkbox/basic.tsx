import { Checkbox } from "../../kit/checkbox";

export default function CheckboxDemo() {
  return (
    <div className="grid gap-3">
      <Checkbox defaultChecked label="Email me product updates" />
      <Checkbox label="Remember this device" />
      <Checkbox disabled label="Beta features (coming soon)" />
    </div>
  );
}
