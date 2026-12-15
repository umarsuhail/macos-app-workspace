"use client";
import { Calculator, Calendar, CreditCard, FileText, Settings, Smile, User } from "lucide-react";
import { useState } from "react";
import { Button } from "../../kit/button";
import { CommandDialog, useCommandShortcut, type CommandGroup } from "../../kit/command";
import { Kbd } from "../../kit/kbd";

const groups: CommandGroup[] = [
  {
    heading: "Suggestions",
    items: [
      { id: "calendar", label: "Calendar", icon: <Calendar /> },
      { id: "emoji", label: "Search emoji", icon: <Smile />, keywords: ["smiley"] },
      { id: "calc", label: "Calculator", icon: <Calculator /> },
    ],
  },
  {
    heading: "Settings",
    items: [
      { id: "profile", label: "Profile", icon: <User />, shortcut: "⌘P" },
      { id: "billing", label: "Billing", icon: <CreditCard />, shortcut: "⌘B" },
      { id: "docs", label: "Documentation", icon: <FileText />, description: "Guides and API reference" },
      { id: "settings", label: "Settings", icon: <Settings />, shortcut: "⌘," },
    ],
  },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  useCommandShortcut(() => setOpen(true));
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="w-64 justify-between text-muted-foreground">
        Search…
        <Kbd size="sm">⌘K</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} groups={groups} />
    </>
  );
}
