import { Stepper } from "../../kit/stepper";

export default function StepperVertical() {
  return (
    <Stepper
      orientation="vertical"
      current={2}
      steps={[
        { title: "Order confirmed", description: "Monday, 9:41" },
        { title: "Shipped", description: "Tuesday, 14:02" },
        { title: "Out for delivery", description: "Today" },
        { title: "Delivered" },
      ]}
    />
  );
}
