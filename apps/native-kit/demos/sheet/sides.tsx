"use client";
import { useState } from "react";
import { Button } from "../../kit/button";
import { Input } from "../../kit/input";
import { Label } from "../../kit/label";
import { Sheet, type SheetProps } from "../../kit/sheet";

export default function SheetSides() {
  const [side, setSide] = useState<SheetProps["side"] | null>(null);
  return (
    <>
      <div className="flex flex-wrap justify-center gap-2">
        {(["right", "left", "bottom", "top"] as const).map((s) => (
          <Button key={s} variant="outline" className="capitalize" onClick={() => setSide(s)}>
            {s}
          </Button>
        ))}
      </div>
      <Sheet
        open={side !== null}
        onOpenChange={(o) => !o && setSide(null)}
        side={side ?? "right"}
        title="Edit profile"
        description="Changes are saved when you press Save."
        footer={
          <>
            <Button variant="outline" onClick={() => setSide(null)}>Cancel</Button>
            <Button variant="gradient" onClick={() => setSide(null)}>Save</Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="sheet-name">Name</Label>
            <Input id="sheet-name" defaultValue="Sara Ali" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sheet-user">Username</Label>
            <Input id="sheet-user" defaultValue="@sara" />
          </div>
        </div>
      </Sheet>
    </>
  );
}
