"use client";
/**
 * Accordion — sections that expand and collapse smoothly.
 *
 *   <Accordion type="single" defaultValue="a" variant="separated">
 *     <AccordionItem value="a">
 *       <AccordionTrigger>Is it accessible?</AccordionTrigger>
 *       <AccordionContent>Yes — buttons, regions and keyboard support.</AccordionContent>
 *     </AccordionItem>
 *   </Accordion>
 */
import * as React from "react";
import { cn } from "./utils";

const itemStyles = {
  /** Divided by lines. */
  default: "border-b border-border last:border-b-0",
  /** Each section its own card. */
  separated: "surface rounded-xl border px-4",
  /** No lines; the open section is tinted. */
  ghost: "rounded-lg px-3 transition-colors data-[state=open]:bg-accent/50",
  /** Cards, and the open one gets a gradient border. */
  gradient: "surface rounded-xl border px-4 data-[state=open]:border-gradient",
};

export type AccordionVariant = keyof typeof itemStyles;

type Ctx = { open: string[]; toggle: (v: string) => void; variant: AccordionVariant };
const AccordionContext = React.createContext<Ctx | null>(null);
type ItemCtx = { value: string; open: boolean; triggerId: string; contentId: string };
const ItemContext = React.createContext<ItemCtx | null>(null);

function useAccordion() {
  const ctx = React.useContext(AccordionContext);
  if (!ctx) throw new Error("Accordion parts must be used inside <Accordion>");
  return ctx;
}
function useItem() {
  const ctx = React.useContext(ItemContext);
  if (!ctx) throw new Error("AccordionTrigger and AccordionContent must be inside <AccordionItem>");
  return ctx;
}

export type AccordionProps = Omit<React.ComponentProps<"div">, "defaultValue"> & {
  /** One section open at a time, or several. Default "single". */
  type?: "single" | "multiple";
  /** With type="single": allow closing the open section. Default true. */
  collapsible?: boolean;
  value?: string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string[]) => void;
  variant?: AccordionVariant;
};

export function Accordion({
  type = "single",
  collapsible = true,
  value,
  defaultValue,
  onValueChange,
  variant = "default",
  className,
  ...props
}: AccordionProps) {
  const [inner, setInner] = React.useState<string[]>(
    defaultValue === undefined ? [] : Array.isArray(defaultValue) ? defaultValue : [defaultValue]
  );
  const open = value ?? inner;
  const toggle = (v: string) => {
    const isOpen = open.includes(v);
    let next: string[];
    if (type === "multiple") next = isOpen ? open.filter((x) => x !== v) : [...open, v];
    else next = isOpen ? (collapsible ? [] : open) : [v];
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  return (
    <AccordionContext.Provider value={{ open, toggle, variant }}>
      <div
        data-slot="accordion"
        data-variant={variant}
        className={cn("flex w-full flex-col", (variant === "separated" || variant === "gradient") && "gap-2", variant === "ghost" && "gap-1", className)}
        {...props}
      />
    </AccordionContext.Provider>
  );
}

export function AccordionItem({ value, className, ...props }: React.ComponentProps<"div"> & { value: string }) {
  const ctx = useAccordion();
  const id = React.useId();
  const open = ctx.open.includes(value);
  return (
    <ItemContext.Provider value={{ value, open, triggerId: `${id}-t`, contentId: `${id}-c` }}>
      <div data-slot="accordion-item" data-state={open ? "open" : "closed"} className={cn(itemStyles[ctx.variant], className)} {...props} />
    </ItemContext.Provider>
  );
}

export function AccordionTrigger({ className, children, ...props }: React.ComponentProps<"button">) {
  const ctx = useAccordion();
  const item = useItem();
  return (
    <h3 className="flex">
      <button
        type="button"
        id={item.triggerId}
        aria-expanded={item.open}
        aria-controls={item.contentId}
        data-state={item.open ? "open" : "closed"}
        onClick={() => ctx.toggle(item.value)}
        className={cn(
          "group/trigger flex flex-1 cursor-pointer items-center justify-between gap-4 py-4 text-left text-sm font-medium transition-colors",
          "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
          className
        )}
        {...props}
      >
        {children}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]/trigger:rotate-180"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </h3>
  );
}

export function AccordionContent({ className, children, ...props }: React.ComponentProps<"div">) {
  const item = useItem();
  return (
    <div
      id={item.contentId}
      role="region"
      aria-labelledby={item.triggerId}
      inert={!item.open}
      data-state={item.open ? "open" : "closed"}
      className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      style={{ gridTemplateRows: item.open ? "1fr" : "0fr", opacity: item.open ? 1 : 0 }}
      {...props}
    >
      <div className="overflow-hidden">
        <div className={cn("pb-4 text-sm leading-relaxed text-muted-foreground", className)}>{children}</div>
      </div>
    </div>
  );
}
