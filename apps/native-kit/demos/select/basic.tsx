"use client";
import { Globe, Smartphone, Server } from "lucide-react";
import { useState } from "react";
import { Select } from "../../kit/select";

export default function SelectDemo() {
  const [target, setTarget] = useState("web");
  return (
    <Select
      aria-label="Deploy target"
      className="w-64"
      value={target}
      onValueChange={setTarget}
      options={[
        { value: "web", label: "Web", description: "Next.js on the edge", icon: <Globe /> },
        { value: "mobile", label: "Mobile", description: "Expo, iOS and Android", icon: <Smartphone /> },
        { value: "server", label: "Server", description: "Node.js container", icon: <Server /> },
        { value: "desktop", label: "Desktop", description: "Coming soon", disabled: true },
      ]}
    />
  );
}
