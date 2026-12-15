/**
 * Bento — a grid of feature cards in mixed sizes, as on product homepages.
 *
 *   <BentoGrid>
 *     <BentoCard className="@2xl:col-span-2" title="Themes" description="16 of them" icon={<Palette />} background={<GradientMesh />} />
 *     <BentoCard title="Glass" description="Three materials" />
 *   </BentoGrid>
 */
import * as React from "react";
import { cn } from "./utils";

export function BentoGrid({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bento-grid"
      className={cn("grid auto-rows-[minmax(11rem,auto)] grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3", className)}
      {...props}
    />
  );
}

const variants = {
  default: "surface border",
  gradient: "surface border border-gradient",
  glow: "surface border border-gradient glow",
  soft: "border border-border/60 bg-gradient-soft",
};

export type BentoCardProps = Omit<React.ComponentProps<"div">, "title"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** Decoration behind the text: a pattern, mesh, image or illustration. */
  background?: React.ReactNode;
  /** A link or button revealed on hover (always shown on touch screens). */
  cta?: React.ReactNode;
  variant?: keyof typeof variants;
};

export function BentoCard({ title, description, icon, background, cta, variant = "default", className, children, ...props }: BentoCardProps) {
  return (
    <div
      data-slot="bento-card"
      className={cn(
        "group/bento relative isolate flex flex-col justify-end overflow-hidden rounded-2xl p-6 text-card-foreground",
        "transition-[transform,box-shadow] duration-300 hover:shadow-xl hover:shadow-black/[0.06] dark:hover:shadow-black/40",
        variants[variant],
        className
      )}
      {...props}
    >
      {background ? (
        <div className="absolute inset-0 -z-10 transition-transform duration-500 ease-out group-hover/bento:scale-105 motion-reduce:transition-none">
          {background}
        </div>
      ) : null}
      {children}
      <div className="flex flex-col gap-1.5 transition-transform duration-300 ease-out group-hover/bento:-translate-y-1 motion-reduce:transition-none">
        {icon ? (
          <span className="mb-2 flex size-10 items-center justify-center rounded-xl bg-gradient text-gradient-foreground shadow-sm [&_svg]:size-5">
            {icon}
          </span>
        ) : null}
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
        {cta ? (
          <div className="mt-2 transition-opacity duration-300 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/bento:opacity-100 [@media(hover:hover)]:group-focus-within/bento:opacity-100">
            {cta}
          </div>
        ) : null}
      </div>
    </div>
  );
}
