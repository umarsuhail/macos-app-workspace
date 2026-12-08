/**
 * <Material> — change the material for one part of the page.
 *
 *   <Material value="glass">            everything inside becomes glass
 *     <Card>…</Card>
 *     <Material value="solid"><Card /></Material>   …except this one
 *   </Material>
 *
 * It renders no box of its own (display: contents), so it doesn't affect layout.
 * Every surface component also takes a `material` prop for a single component.
 * Works as a Server Component.
 */
import * as React from "react";
import type { Material as MaterialName } from "./themes";
import { cn } from "./utils";

export function materialClass(material?: MaterialName) {
  return material ? `material-${material}` : undefined;
}

export function Material({
  value,
  className,
  children,
}: {
  value: MaterialName;
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("contents", materialClass(value), className)}>{children}</div>;
}
