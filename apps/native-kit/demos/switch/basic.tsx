"use client";
import { useState } from "react";
import { Label } from "../../kit/label";
import { Switch } from "../../kit/switch";

export default function SwitchDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex items-center gap-3">
      <Switch id="notify" checked={on} onCheckedChange={setOn} aria-labelledby="notify-label" />
      <Label id="notify-label" htmlFor="notify">Notifications {on ? "on" : "off"}</Label>
    </div>
  );
}
