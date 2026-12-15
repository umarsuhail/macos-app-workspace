"use client";
import { useState } from "react";
import { Button } from "../../kit/button";
import { Stepper } from "../../kit/stepper";

const steps = [
  { title: "Account", description: "Email and password" },
  { title: "Workspace", description: "Name your team" },
  { title: "Invite", description: "Bring your people" },
  { title: "Launch" },
];

export default function StepperDemo() {
  const [current, setCurrent] = useState(1);
  return (
    <div className="grid w-full max-w-2xl gap-8">
      <Stepper steps={steps} current={current} variant="gradient" onStepClick={setCurrent} />
      <div className="flex justify-center gap-2">
        <Button variant="outline" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>Back</Button>
        <Button variant="gradient" disabled={current === steps.length} onClick={() => setCurrent((c) => c + 1)}>
          {current >= steps.length - 1 ? "Finish" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
