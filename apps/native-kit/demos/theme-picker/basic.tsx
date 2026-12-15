import { MaterialPicker, ThemePicker } from "../../kit/theme-picker";

export default function ThemePickerDemo() {
  return (
    <div className="grid justify-items-center gap-4">
      <ThemePicker />
      <MaterialPicker />
    </div>
  );
}
