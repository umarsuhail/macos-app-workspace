"use client";
import { useState } from "react";
import { Calendar, Camera, Mail, Music, StickyNote, Trash2 } from "lucide-react";
import { Alert } from "./kit/alert";
import { Aurora } from "./kit/aurora";
import { Spotlight } from "./kit/spotlight";
import { Dock, DockItem, DockSeparator } from "./kit/dock";
import { Material } from "./kit/material";
import { Avatar } from "./kit/avatar";
import { Badge } from "./kit/badge";
import { Button } from "./kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./kit/card";
import { Checkbox } from "./kit/checkbox";
import { Dialog } from "./kit/dialog";
import { Input } from "./kit/input";
import { Label } from "./kit/label";
import { Separator } from "./kit/separator";
import { Skeleton } from "./kit/skeleton";
import { Switch } from "./kit/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./kit/tabs";
import { Text } from "./kit/text";
import { Textarea } from "./kit/textarea";
import { MaterialPicker, ThemePicker } from "./kit/theme-picker";
import { useToast } from "./kit/toast";

function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Delete your account?"
        description="This removes your profile and messages. You can't undo it."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => setOpen(false)}>Delete</Button>
          </>
        }
      />
    </>
  );
}

const dockApps = [
  { id: "mail", name: "Mail", icon: Mail, color: "from-sky-400 to-blue-600" },
  { id: "calendar", name: "Calendar", icon: Calendar, color: "from-rose-400 to-red-600" },
  { id: "notes", name: "Notes", icon: StickyNote, color: "from-amber-300 to-yellow-500" },
  { id: "music", name: "Music", icon: Music, color: "from-pink-400 to-fuchsia-600" },
  { id: "camera", name: "Camera", icon: Camera, color: "from-zinc-500 to-zinc-800" },
];

function DockDemo() {
  const [open, setOpen] = useState<string[]>(["mail"]);
  const [launches, setLaunches] = useState<Record<string, number>>({});
  const launch = (id: string) => {
    setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
    if (!open.includes(id)) setLaunches((l) => ({ ...l, [id]: (l[id] ?? 0) + 1 }));
  };
  return (
    <div className="flex h-32 items-end">
      <Dock material="glass">
        {dockApps.map(({ id, name, icon: Icon, color }) => (
          <DockItem key={id} label={name} active={open.includes(id)} bounce={launches[id]} onClick={() => launch(id)}>
            <span className={`grid size-full place-items-center rounded-[22%] bg-linear-to-br text-white shadow-md ${color}`}>
              <Icon className="size-1/2" />
            </span>
          </DockItem>
        ))}
        <DockSeparator />
        <DockItem label="Trash">
          <span className="grid size-full place-items-center rounded-[22%] bg-secondary text-secondary-foreground shadow-md">
            <Trash2 className="size-1/2" />
          </span>
        </DockItem>
      </Dock>
    </div>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => toast({ title: "Saved", description: "Your changes are live." })}>
        Show toast
      </Button>
      <Button variant="success" onClick={() => toast({ title: "Phones linked!", variant: "success" })}>
        Success
      </Button>
      <Button
        variant="destructive"
        onClick={() => toast({ title: "Couldn't send", description: "Check your connection.", variant: "destructive" })}
      >
        Error
      </Button>
    </div>
  );
}

function SwitchDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex items-center gap-3">
      <Switch id="notify" checked={on} onCheckedChange={setOn} aria-labelledby="notify-label" />
      <Label id="notify-label" htmlFor="notify">Notifications {on ? "on" : "off"}</Label>
    </div>
  );
}

export const previews: Record<string, () => React.ReactNode> = {
  button: () => (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button>Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="accent">Accent</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Delete</Button>
      <Button variant="success">Save</Button>
      <Button variant="glass">Glass</Button>
      <Button variant="link">Link</Button>
      <Button loading>Saving</Button>
    </div>
  ),
  card: () => (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create project</CardTitle>
        <CardDescription>Start something new in one click.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        <Label htmlFor="pname">Name</Label>
        <Input id="pname" placeholder="My app" />
      </CardContent>
      <CardFooter className="justify-end">
        <Button variant="outline">Cancel</Button>
        <Button>Create</Button>
      </CardFooter>
    </Card>
  ),
  input: () => (
    <div className="grid w-full max-w-sm gap-4">
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" placeholder="you@example.com" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="bad">With an error</Label>
        <Input id="bad" error defaultValue="not-an-email" />
      </div>
    </div>
  ),
  textarea: () => (
    <div className="grid w-full max-w-sm gap-2">
      <Label htmlFor="msg">Message</Label>
      <Textarea id="msg" placeholder="Write something nice…" />
    </div>
  ),
  label: () => (
    <div className="flex items-center gap-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept the terms</Label>
    </div>
  ),
  text: () => (
    <div className="grid gap-2">
      <Text variant="h2">The quick brown fox</Text>
      <Text variant="lead">A short lead paragraph that introduces the page.</Text>
      <Text>Body text reads comfortably at this size and line height.</Text>
      <Text variant="muted">Muted text for hints and metadata.</Text>
    </div>
  ),
  badge: () => (
    <div className="flex flex-wrap justify-center gap-2">
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="success">Online</Badge>
      <Badge variant="warning">Away</Badge>
      <Badge variant="info">New</Badge>
      <Badge variant="destructive">Error</Badge>
    </div>
  ),
  separator: () => (
    <div className="w-full max-w-sm">
      <Text variant="small">native-kit</Text>
      <Text variant="muted" className="mt-1">Components for Next.js and Expo.</Text>
      <Separator className="my-4" />
      <div className="flex h-5 items-center gap-4 text-sm">
        <span>Docs</span>
        <Separator orientation="vertical" />
        <span>Themes</span>
        <Separator orientation="vertical" />
        <span>CLI</span>
      </div>
    </div>
  ),
  avatar: () => (
    <div className="flex items-center gap-3">
      <Avatar fallback="Sara Ali" />
      <Avatar fallback="Omar" size={48} />
      <Avatar src="/does-not-exist.png" fallback="Lina K" size={56} />
    </div>
  ),
  alert: () => (
    <div className="grid w-full max-w-lg gap-3">
      <Alert title="Heads up" description="You can add components with the CLI." />
      <Alert variant="success" title="Connected" description="Both phones are linked." />
      <Alert variant="destructive" title="Connection lost" description="Check your internet and try again." />
    </div>
  ),
  switch: () => <SwitchDemo />,
  checkbox: () => (
    <div className="grid gap-3">
      <Checkbox label="Email me about updates" defaultChecked />
      <Checkbox label="Share my location" />
      <Checkbox label="Disabled" disabled />
    </div>
  ),
  dialog: () => <DialogDemo />,
  tabs: () => (
    <Tabs defaultValue="account" className="w-full max-w-sm">
      <TabsList className="w-full">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account" className="grid gap-2">
        <Label htmlFor="tname">Name</Label>
        <Input id="tname" defaultValue="Sara Ali" />
      </TabsContent>
      <TabsContent value="password" className="grid gap-2">
        <Label htmlFor="tpass">New password</Label>
        <Input id="tpass" type="password" />
      </TabsContent>
    </Tabs>
  ),
  skeleton: () => (
    <div className="flex items-center gap-4">
      <Skeleton className="size-12 rounded-full" />
      <div className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  ),
  toast: () => <ToastDemo />,
  "theme-picker": () => (
    <div className="grid justify-items-center gap-4">
      <ThemePicker />
      <MaterialPicker />
    </div>
  ),
  aurora: () => (
    <Card material="glass" className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Glass needs something to blur</CardTitle>
        <CardDescription>The colors behind this card are an Aurora, drifting slowly in theme colors.</CardDescription>
      </CardHeader>
    </Card>
  ),
  dock: () => <DockDemo />,
  spotlight: () => (
    <Spotlight className="w-full max-w-sm rounded-xl">
      <Card material="glass">
        <CardHeader>
          <CardTitle>Move your cursor over me</CardTitle>
          <CardDescription>A soft light follows the pointer. Hidden on touch and with reduced motion.</CardDescription>
        </CardHeader>
      </Card>
    </Spotlight>
  ),
};

/** The same content in each material, side by side. */
export function MaterialsDemo() {
  return (
    <div className="relative isolate grid gap-4 overflow-hidden rounded-xl border border-border p-6 @2xl:grid-cols-3">
      <Aurora intensity="vivid" />
      {(["solid", "glass", "frosted"] as const).map((m) => (
        <Material key={m} value={m}>
          <Card>
            <CardHeader>
              <CardTitle className="capitalize">{m}</CardTitle>
              <CardDescription>
                {m === "solid" ? "Opaque, classic." : m === "glass" ? "Blurred and see-through." : "Heavier blur, more opaque."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Input placeholder="Type here" aria-label={`${m} input`} />
              <Button variant="outline" size="sm">Button</Button>
            </CardContent>
          </Card>
        </Material>
      ))}
    </div>
  );
}

export function PreviewInline({ name }: { name: string }) {
  const render = previews[name];
  return <>{render ? render() : null}</>;
}

export function Preview({ name }: { name: string }) {
  const render = previews[name];
  return (
    <div className="relative isolate flex min-h-56 items-center justify-center overflow-hidden rounded-xl border border-border bg-background/40 p-6 @2xl:p-10">
      <Aurora />
      {render ? render() : <Text variant="muted">Mobile only — see the code tab.</Text>}
    </div>
  );
}
