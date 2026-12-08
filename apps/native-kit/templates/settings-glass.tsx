"use client";
/**
 * Glass settings page: profile, notifications, appearance (theme + material)
 * and a danger zone with a confirm dialog. Hook the handlers up to your API.
 *
 *   // app/settings/page.tsx
 *   import { SettingsGlass } from "@/components/templates/settings-glass";
 *   export default function Page() { return <SettingsGlass />; }
 */
import { useState } from "react";
import { Alert } from "../kit/alert";
import { Aurora } from "../kit/aurora";
import { Avatar } from "../kit/avatar";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../kit/card";
import { Dialog } from "../kit/dialog";
import { Input } from "../kit/input";
import { Label } from "../kit/label";
import { Separator } from "../kit/separator";
import { Switch } from "../kit/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../kit/tabs";
import { Textarea } from "../kit/textarea";
import { MaterialPicker, ThemePicker } from "../kit/theme-picker";
import { materialClass } from "../kit/material";
import type { Material } from "../kit/themes";
import { cn } from "../kit/utils";

const NOTIFICATIONS = [
  { id: "mentions", label: "Mentions", hint: "When someone mentions you", on: true },
  { id: "updates", label: "Product updates", hint: "New features and improvements", on: true },
  { id: "digest", label: "Weekly digest", hint: "A summary every Monday", on: false },
  { id: "marketing", label: "Offers", hint: "Discounts and promotions", on: false },
];

export function SettingsGlass({ className, material }: { className?: string; material?: Material }) {
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notify, setNotify] = useState(() => Object.fromEntries(NOTIFICATIONS.map((n) => [n.id, n.on])));

  return (
    <div className={cn(materialClass(material), "relative isolate min-h-full overflow-hidden px-4 py-10 @2xl:py-16", className)}>
      <Aurora />

      <div className="mx-auto grid max-w-2xl gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your profile, notifications and look.</p>
        </div>

        <Tabs defaultValue="profile">
          <TabsList className="w-full @2xl:w-auto">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Profile</CardTitle>
                <CardDescription>This is how others see you.</CardDescription>
              </CardHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSaved(true);
                  setTimeout(() => setSaved(false), 2000);
                }}
              >
                <CardContent className="grid gap-5">
                  <div className="flex items-center gap-4">
                    <Avatar fallback="Sara Ali" size={64} />
                    <Button variant="glass" size="sm">Change photo</Button>
                  </div>
                  <div className="grid gap-4 @2xl:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="s-name">Name</Label>
                      <Input id="s-name" name="name" defaultValue="Sara Ali" autoComplete="name" />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="s-email">Email</Label>
                      <Input id="s-email" name="email" type="email" defaultValue="sara@acme.co" autoComplete="email" />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="s-bio">Bio</Label>
                    <Textarea id="s-bio" name="bio" placeholder="A line or two about you" />
                  </div>
                </CardContent>
                <CardFooter className="justify-end gap-3">
                  <span role="status" className="text-sm text-success">{saved ? "Saved" : ""}</span>
                  <Button type="submit">Save changes</Button>
                </CardFooter>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>Choose what we email you about.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-1">
                {NOTIFICATIONS.map((n, i) => (
                  <div key={n.id}>
                    {i > 0 ? <Separator className="my-3" /> : null}
                    <div className="flex items-center justify-between gap-4">
                      <div className="grid gap-0.5">
                        <Label htmlFor={`n-${n.id}`}>{n.label}</Label>
                        <span className="text-sm text-muted-foreground">{n.hint}</span>
                      </div>
                      <Switch
                        id={`n-${n.id}`}
                        checked={notify[n.id]}
                        onCheckedChange={(v) => setNotify((s) => ({ ...s, [n.id]: v }))}
                        aria-label={n.label}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance">
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Changes apply instantly and are remembered on this device.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid gap-3">
                  <Label>Theme</Label>
                  <ThemePicker />
                </div>
                <div className="grid gap-3">
                  <Label>Material</Label>
                  <MaterialPicker className="w-fit" />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Alert
          variant="destructive"
          title="Delete account"
          description="Permanently remove your account and all of its data."
        >
          <div className="mt-2">
            <Button variant="destructive" size="sm" onClick={() => setConfirm(true)}>
              Delete account
            </Button>
          </div>
        </Alert>
      </div>

      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete your account?"
        description="This can't be undone. All your projects and data will be removed."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => setConfirm(false)}>Delete</Button>
          </>
        }
      />
    </div>
  );
}
