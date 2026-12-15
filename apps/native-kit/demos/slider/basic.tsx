import { Slider } from "../../kit/slider";

export default function SliderDemo() {
  return (
    <div className="grid w-full max-w-sm gap-6">
      <Slider aria-label="Volume" defaultValue={40} />
      <Slider aria-label="Brightness" defaultValue={70} variant="gradient" showValue />
      <Slider aria-label="Price" defaultValue={240} min={0} max={500} step={10} variant="gradient" showValue={(v) => `$${v}`} />
    </div>
  );
}
