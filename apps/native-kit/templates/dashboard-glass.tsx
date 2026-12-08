"use client";
/**
 * Glass dashboard: sidebar, stat cards, a bar chart, activity and tasks.
 * Swap the sample data for yours.
 *
 *   // app/dashboard/page.tsx
 *   import { DashboardGlass } from "@/components/templates/dashboard-glass";
 *   export default function Page() { return <DashboardGlass />; }
 */
import { useState } from "react";
import { Alert } from "../kit/alert";
import { Aurora } from "../kit/aurora";
import { Avatar } from "../kit/avatar";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../kit/card";
import { Checkbox } from "../kit/checkbox";
import { Input } from "../kit/input";
import { Tabs, TabsList, TabsTrigger } from "../kit/tabs";
import { materialClass } from "../kit/material";
import type { Material } from "../kit/themes";
import { cn } from "../kit/utils";

const NAV = ["Overview", "Customers", "Orders", "Reports", "Settings"];

const STATS = [
  { label: "Revenue", value: "$48,295", delta: "+12.4%", up: true },
  { label: "Active users", value: "8,412", delta: "+5.1%", up: true },
  { label: "New orders", value: "1,209", delta: "+18.0%", up: true },
  { label: "Refunds", value: "37", delta: "-3.2%", up: false },
];

const CHART = {
  week: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], values: [42, 58, 51, 74, 66, 88, 71] },
  month: { labels: ["W1", "W2", "W3", "W4"], values: [61, 72, 68, 90] },
};

const ACTIVITY = [
  { name: "Lina Karim", text: "upgraded to Pro", time: "2m" },
  { name: "Omar Haddad", text: "placed order #4821", time: "18m" },
  { name: "Maya Chen", text: "left a 5-star review", time: "1h" },
  { name: "Yusuf Ali", text: "requested a refund", time: "3h" },
];

const TASKS = ["Review Q4 report", "Reply to 3 support tickets", "Ship onboarding emails", "Plan next sprint"];

export function DashboardGlass({ className, material = "glass" }: { className?: string; material?: Material }) {
  const [active, setActive] = useState("Overview");
  const [range, setRange] = useState<keyof typeof CHART>("week");
  const chart = CHART[range];
  const max = Math.max(...chart.values);

  return (
    <div className={cn(materialClass(material), "relative isolate min-h-full overflow-hidden p-3 @2xl:p-4", className)}>
      <Aurora />

      <div className="grid gap-4 @3xl:grid-cols-[220px_minmax(0,1fr)]">
        {/* Sidebar */}
        <Card className="hidden flex-col gap-1 p-3 @3xl:flex">
          <div className="mb-4 flex items-center gap-2 px-2 pt-1 font-semibold">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-xs text-primary-foreground">A</span>
            Acme
          </div>
          <nav aria-label="Main" className="grid gap-1">
            {NAV.map((n) => (
              <Button
                key={n}
                variant="ghost"
                aria-current={active === n ? "page" : undefined}
                onClick={() => setActive(n)}
                className={cn("justify-start", active === n && "surface-control shadow-sm")}
              >
                {n}
              </Button>
            ))}
          </nav>
          <div className="mt-auto flex items-center gap-2 rounded-lg p-2">
            <Avatar fallback="Sara Ali" size={32} />
            <div className="min-w-0 text-sm">
              <div className="truncate font-medium">Sara Ali</div>
              <div className="truncate text-xs text-muted-foreground">sara@acme.co</div>
            </div>
          </div>
        </Card>

        <main className="grid min-w-0 content-start gap-4">
          {/* Top bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <h1 className="text-2xl font-semibold tracking-tight">Good evening, Sara</h1>
              <p className="text-sm text-muted-foreground">Here&apos;s what happened this week.</p>
            </div>
            <Input aria-label="Search" placeholder="Search…" className="hidden w-56 @2xl:flex" />
            <Button variant="glass">Export</Button>
          </div>

          {/* Stats */}
          <div className="grid gap-4 @2xl:grid-cols-2 @7xl:grid-cols-4">
            {STATS.map((s) => (
              <Card key={s.label}>
                <CardHeader className="gap-3 pb-6">
                  <CardDescription>{s.label}</CardDescription>
                  <div className="flex items-end justify-between gap-2">
                    <span className="text-2xl font-semibold tracking-tight">{s.value}</span>
                    <Badge variant={s.up ? "success" : "destructive"}>{s.delta}</Badge>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 @5xl:grid-cols-3">
            {/* Chart */}
            <Card className="@5xl:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <div className="grid gap-1.5">
                  <CardTitle>Revenue</CardTitle>
                  <CardDescription>{range === "week" ? "Last 7 days" : "Last 4 weeks"}</CardDescription>
                </div>
                <Tabs value={range} onValueChange={(v) => setRange(v as keyof typeof CHART)}>
                  <TabsList>
                    <TabsTrigger value="week">7d</TabsTrigger>
                    <TabsTrigger value="month">30d</TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>
              <CardContent>
                <div className="flex h-52 items-end gap-2 @2xl:gap-3" role="img" aria-label={`Revenue bar chart: ${chart.labels.map((l, i) => `${l} ${chart.values[i]}`).join(", ")}`}>
                  {chart.values.map((v, i) => (
                    <div key={chart.labels[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <div
                        className="w-full rounded-t-md bg-linear-to-t from-primary/70 to-primary transition-[height] duration-500"
                        style={{ height: `${(v / max) * 100}%` }}
                      />
                      <span className="text-xs text-muted-foreground">{chart.labels[i]}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Activity</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {ACTIVITY.map((a) => (
                  <div key={a.name} className="flex items-center gap-3">
                    <Avatar fallback={a.name} size={34} />
                    <p className="min-w-0 flex-1 text-sm">
                      <span className="font-medium">{a.name}</span>{" "}
                      <span className="text-muted-foreground">{a.text}</span>
                    </p>
                    <span className="text-xs text-muted-foreground">{a.time}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 @5xl:grid-cols-3">
            <Card className="@5xl:col-span-2">
              <CardHeader>
                <CardTitle>Tasks</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 @2xl:grid-cols-2">
                {TASKS.map((t, i) => (
                  <Checkbox key={t} label={t} defaultChecked={i === 0} />
                ))}
              </CardContent>
            </Card>
            <Alert variant="info" title="Tip" description="Switch the theme or material — every card follows." />
          </div>
        </main>
      </div>
    </div>
  );
}
