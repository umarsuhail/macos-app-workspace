/** Usage snippets shown on each component page. */
type Example = { web?: string; native?: string };

export const examples: Record<string, Example> = {
  button: {
    web: `import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

<Button>Save</Button>
<Button variant="outline" size="sm">Cancel</Button>
<Button variant="destructive" loading>Deleting</Button>

{/* Style a Next.js Link as a button */}
<Link href="/docs" className={buttonVariants({ variant: "secondary" })}>Docs</Link>`,
    native: `import { Button } from "@/components/ui/button";

<Button onPress={save}>Save</Button>
<Button variant="outline" size="sm">Cancel</Button>
<Button variant="destructive" loading>Deleting</Button>`,
  },
  card: {
    web: `import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

<Card>
  <CardHeader>
    <CardTitle>Create project</CardTitle>
    <CardDescription>Start something new.</CardDescription>
  </CardHeader>
  <CardContent>…</CardContent>
  <CardFooter className="justify-end">
    <Button>Create</Button>
  </CardFooter>
</Card>`,
    native: `import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

<Card>
  <CardHeader>
    <CardTitle>Your profile</CardTitle>
  </CardHeader>
  <CardContent>…</CardContent>
</Card>`,
  },
  input: {
    web: `import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

<Label htmlFor="email">Email</Label>
<Input id="email" type="email" placeholder="you@example.com" />
<Input error defaultValue="not-an-email" />`,
    native: `import { Input } from "@/components/ui/input";

<Input placeholder="Your name" value={name} onChangeText={setName} />
<Input multiline placeholder="Status" />
<Input error />`,
  },
  textarea: {
    web: `import { Textarea } from "@/components/ui/textarea";

<Textarea placeholder="Write something nice…" />`,
  },
  label: {
    web: `import { Label } from "@/components/ui/label";

<Label htmlFor="terms">Accept the terms</Label>`,
    native: `import { Label } from "@/components/ui/label";

<Label>Display name</Label>
<Input />`,
  },
  text: {
    web: `import { Text } from "@/components/ui/text";

<Text variant="h1">Title</Text>
<Text variant="lead">Intro</Text>
<Text>Body</Text>
<Text variant="muted" as="span">Hint</Text>`,
    native: `import { Text } from "@/components/ui/text";

<Text variant="h1">Title</Text>
<Text variant="muted">Hint</Text>`,
  },
  badge: {
    web: `import { Badge } from "@/components/ui/badge";

<Badge variant="success">Online</Badge>`,
    native: `import { Badge } from "@/components/ui/badge";

<Badge variant="success">Online</Badge>`,
  },
  separator: {
    web: `import { Separator } from "@/components/ui/separator";

<Separator className="my-4" />
<Separator orientation="vertical" />`,
    native: `import { Separator } from "@/components/ui/separator";

<Separator />`,
  },
  avatar: {
    web: `import { Avatar } from "@/components/ui/avatar";

<Avatar src={user.photoUrl} fallback="Sara Ali" size={48} />`,
    native: `import { Avatar } from "@/components/ui/avatar";

<Avatar source={{ uri: user.photoUrl }} fallback="Sara Ali" size={48} />`,
  },
  alert: {
    web: `import { Alert } from "@/components/ui/alert";

<Alert variant="destructive" title="Connection lost" description="Try again." />`,
    native: `import { Alert } from "@/components/ui/alert";

<Alert variant="destructive" title="Connection lost" description="Try again." />`,
  },
  switch: {
    web: `"use client";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";

const [on, setOn] = useState(true);
<Switch checked={on} onCheckedChange={setOn} aria-label="Notifications" />`,
    native: `import { Switch } from "@/components/ui/switch";

<Switch checked={on} onCheckedChange={setOn} accessibilityLabel="Notifications" />`,
  },
  checkbox: {
    web: `import { Checkbox } from "@/components/ui/checkbox";

<Checkbox label="Email me about updates" name="updates" defaultChecked />`,
    native: `import { Checkbox } from "@/components/ui/checkbox";

<Checkbox label="Share my location" checked={share} onCheckedChange={setShare} />`,
  },
  dialog: {
    web: `"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

const [open, setOpen] = useState(false);

<Button onClick={() => setOpen(true)}>Delete</Button>
<Dialog
  open={open}
  onOpenChange={setOpen}
  title="Delete your account?"
  description="You can't undo this."
  footer={<>
    <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
    <Button variant="destructive" onClick={remove}>Delete</Button>
  </>}
/>`,
    native: `import { Dialog } from "@/components/ui/dialog";

<Dialog
  open={open}
  onOpenChange={setOpen}
  title="Reset your profile?"
  footer={<Button variant="destructive" onPress={reset}>Reset</Button>}
/>`,
  },
  tabs: {
    web: `import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

<Tabs defaultValue="account">
  <TabsList>
    <TabsTrigger value="account">Account</TabsTrigger>
    <TabsTrigger value="password">Password</TabsTrigger>
  </TabsList>
  <TabsContent value="account">…</TabsContent>
  <TabsContent value="password">…</TabsContent>
</Tabs>`,
    native: `import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

<Tabs defaultValue="today">
  <TabsList>
    <TabsTrigger value="today">Today</TabsTrigger>
    <TabsTrigger value="all">All</TabsTrigger>
  </TabsList>
  <TabsContent value="today">…</TabsContent>
  <TabsContent value="all">…</TabsContent>
</Tabs>`,
  },
  skeleton: {
    web: `import { Skeleton } from "@/components/ui/skeleton";

<Skeleton className="h-4 w-48" />`,
    native: `import { Skeleton } from "@/components/ui/skeleton";

<Skeleton className="h-4 w-48" />`,
  },
  toast: {
    web: `// app/layout.tsx — inside <ThemeProvider>
import { ToastProvider } from "@/components/ui/toast";
<ToastProvider>{children}</ToastProvider>

// any client component
"use client";
import { useToast } from "@/components/ui/toast";
const { toast } = useToast();
toast({ title: "Saved", variant: "success" });`,
    native: `// App root — inside <ThemeProvider>
<ToastProvider>{children}</ToastProvider>

// any screen
const { toast } = useToast();
toast({ title: "Saved", variant: "success" });`,
  },
  "theme-picker": {
    web: `import { ThemePicker, ThemeSelect } from "@/components/ui/theme-picker";

<ThemePicker />                       {/* swatches */}
<ThemeSelect />                       {/* compact dropdown for headers */}
<ThemePicker only={["light", "dark", "rose"]} />`,
    native: `import { ThemePicker } from "@/components/ui/theme-picker";

<ThemePicker />`,
  },
  aurora: {
    web: `import { Aurora } from "@/components/ui/aurora";
import { Card } from "@/components/ui/card";

{/* The parent needs "relative isolate" so the aurora stays behind its content */}
<section className="relative isolate overflow-hidden p-10">
  <Aurora intensity="vivid" />
  <Card material="glass">…</Card>
</section>

{/* Or behind the whole page, in app/layout.tsx */}
<Aurora position="fixed" intensity="subtle" />`,
    native: `import { GlassScreen } from "@/components/ui/aurora";

// GlassScreen = Aurora background + the wiring Android needs to blur it
export default function Home() {
  return (
    <GlassScreen>
      <ScrollView contentContainerClassName="gap-4 p-5 pt-16">
        <Card material="glass">…</Card>
      </ScrollView>
    </GlassScreen>
  );
}

// A photo instead of the aurora:
<GlassScreen background={<Image source={bg} className="h-full w-full" />}>`,
  },
  spotlight: {
    web: `import { Spotlight } from "@/components/ui/spotlight";

<Spotlight className="rounded-xl">
  <Card material="glass">…</Card>
</Spotlight>`,
  },
};
