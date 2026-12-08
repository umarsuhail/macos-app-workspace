"use client";
/**
 * Glass pricing page with a monthly/yearly switch and a spotlight on the
 * featured plan. Edit PLANS to change tiers.
 *
 *   // app/pricing/page.tsx
 *   import { PricingGlass } from "@/components/templates/pricing-glass";
 *   export default function Page() { return <PricingGlass />; }
 */
import { useState } from "react";
import { Aurora } from "../kit/aurora";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../kit/card";
import { Label } from "../kit/label";
import { Spotlight } from "../kit/spotlight";
import { Switch } from "../kit/switch";
import { materialClass } from "../kit/material";
import type { Material } from "../kit/themes";
import { cn } from "../kit/utils";

const PLANS = [
  {
    name: "Starter",
    description: "For trying things out.",
    monthly: 0,
    yearly: 0,
    features: ["1 project", "Basic analytics", "Community support"],
    cta: "Start free",
  },
  {
    name: "Pro",
    description: "For growing products.",
    monthly: 12,
    yearly: 10,
    features: ["Unlimited projects", "Advanced analytics", "Custom domains", "Priority support"],
    cta: "Get Pro",
    featured: true,
  },
  {
    name: "Team",
    description: "For teams that ship together.",
    monthly: 29,
    yearly: 24,
    features: ["Everything in Pro", "Up to 20 members", "Roles & permissions", "SSO"],
    cta: "Contact sales",
  },
];

function Check() {
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0 text-primary" fill="none" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PricingGlass({ className, material = "glass" }: { className?: string; material?: Material }) {
  const [yearly, setYearly] = useState(true);

  return (
    <div className={cn(materialClass(material), "relative isolate min-h-full overflow-hidden px-4 py-16 @2xl:py-24", className)}>
      <Aurora intensity="vivid" />

      <div className="mx-auto grid max-w-5xl gap-12">
        <div className="mx-auto grid max-w-2xl gap-4 text-center">
          <Badge variant="secondary" className="mx-auto">Pricing</Badge>
          <h1 className="text-4xl font-bold tracking-tight text-balance @2xl:text-5xl">Simple plans that grow with you</h1>
          <p className="text-lg text-muted-foreground">Start free. Upgrade when you need more. Cancel any time.</p>
          <div className="mt-2 flex items-center justify-center gap-3">
            <Label htmlFor="billing" className={cn(!yearly && "text-foreground", yearly && "text-muted-foreground")}>Monthly</Label>
            <Switch id="billing" checked={yearly} onCheckedChange={setYearly} aria-label="Bill yearly" />
            <Label htmlFor="billing" className={cn(yearly ? "text-foreground" : "text-muted-foreground")}>
              Yearly <span className="text-success">· save 20%</span>
            </Label>
          </div>
        </div>

        <div className="grid items-center gap-6 @3xl:grid-cols-3">
          {PLANS.map((plan) => {
            const price = yearly ? plan.yearly : plan.monthly;
            const card = (
              <Card className={cn("flex h-full flex-col", plan.featured && "border-primary/60 @3xl:py-4")}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{plan.name}</CardTitle>
                    {plan.featured ? <Badge>Most popular</Badge> : null}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-bold tracking-tight">${price}</span>
                    <span className="text-sm text-muted-foreground">/ month</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {price === 0 ? "Free forever" : yearly ? `Billed $${price * 12} yearly` : "Billed monthly"}
                  </p>
                </CardHeader>
                <CardContent className="flex-1">
                  <ul className="grid gap-2.5 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <Check />
                        {f}
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button variant={plan.featured ? "default" : "glass"} className="w-full">
                    {plan.cta}
                  </Button>
                </CardFooter>
              </Card>
            );
            return plan.featured ? (
              <Spotlight key={plan.name} className="h-full rounded-xl">
                {card}
              </Spotlight>
            ) : (
              <div key={plan.name} className="h-full">
                {card}
              </div>
            );
          })}
        </div>

        <p className="text-center text-sm text-muted-foreground">Prices in USD. Taxes may apply.</p>
      </div>
    </div>
  );
}
