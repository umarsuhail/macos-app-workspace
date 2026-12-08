import * as React from "react";
import { cn } from "./utils";

const variants = {
  h1: { tag: "h1", cls: "scroll-m-20 text-4xl font-bold tracking-tight text-foreground" },
  h2: { tag: "h2", cls: "scroll-m-20 text-2xl font-semibold tracking-tight text-foreground" },
  h3: { tag: "h3", cls: "scroll-m-20 text-xl font-semibold text-foreground" },
  h4: { tag: "h4", cls: "scroll-m-20 text-lg font-semibold text-foreground" },
  p: { tag: "p", cls: "leading-7 text-foreground" },
  lead: { tag: "p", cls: "text-xl text-muted-foreground" },
  large: { tag: "div", cls: "text-lg font-semibold text-foreground" },
  small: { tag: "small", cls: "text-sm font-medium leading-none text-foreground" },
  muted: { tag: "p", cls: "text-sm text-muted-foreground" },
} as const;

export type TextVariant = keyof typeof variants;

export type TextProps = React.HTMLAttributes<HTMLElement> & {
  variant?: TextVariant;
  /** Render a different element, e.g. as="span". */
  as?: React.ElementType;
};

export function Text({ variant = "p", as, className, ...props }: TextProps) {
  const v = variants[variant];
  const Tag = (as ?? v.tag) as React.ElementType;
  return <Tag data-slot="text" className={cn(v.cls, className)} {...props} />;
}
