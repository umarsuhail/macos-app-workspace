import { Select } from "../../kit/select";

const fruits = ["Apple", "Banana", "Blueberry", "Grapes", "Pineapple"].map((f) => ({ value: f.toLowerCase(), label: f }));

export default function SelectVariants() {
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Select aria-label="Default" placeholder="Default" options={fruits} />
      <Select aria-label="Filled" variant="filled" placeholder="Filled" options={fruits} />
      <Select aria-label="Glass" variant="glass" placeholder="Glass" options={fruits} />
    </div>
  );
}
