"use client";
/**
 * RadioGroup — pick one of a few options. Uses real radio inputs, so arrow
 * keys and forms work as usual. The "cards" and "gradient" variants turn each
 * option into a selectable card (plans, shipping speeds, payment methods).
 *
 *   <RadioGroup defaultValue="pro" variant="cards" aria-label="Plan">
 *     <RadioGroupItem value="free" label="Free" description="For side projects" />
 *     <RadioGroupItem value="pro" label="Pro" description="$12 a month" />
 *   </RadioGroup>
 */
import * as React from "react";
import { cn } from "./utils";

export type RadioGroupVariant = "default" | "cards" | "gradient";

type Ctx = { name: string; value: string | undefined; setValue: (v: string) => void; variant: RadioGroupVariant; disabled?: boolean };
const RadioContext = React.createContext<Ctx | null>(null);

export type RadioGroupProps = Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Form field name. */
  name?: string;
  variant?: RadioGroupVariant;
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
};

export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  name,
  variant = "default",
  orientation = "vertical",
  disabled,
  className,
  ...props
}: RadioGroupProps) {
  const autoName = React.useId();
  const [inner, setInner] = React.useState(defaultValue);
  const current = value ?? inner;
  const setValue = (v: string) => {
    if (value === undefined) setInner(v);
    onValueChange?.(v);
  };
  return (
    <RadioContext.Provider value={{ name: name ?? autoName, value: current, setValue, variant, disabled }}>
      <div
        role="radiogroup"
        aria-orientation={orientation}
        data-slot="radio-group"
        className={cn(
          "grid gap-3",
          orientation === "horizontal" && "grid-flow-col auto-cols-fr",
          className
        )}
        {...props}
      />
    </RadioContext.Provider>
  );
}

export type RadioGroupItemProps = {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  /** An icon or picture, shown in the card variants. */
  icon?: React.ReactNode;
  /** Something on the right of a card, e.g. a price. */
  aside?: React.ReactNode;
  disabled?: boolean;
  className?: string;
};

export function RadioGroupItem({ value, label, description, icon, aside, disabled, className }: RadioGroupItemProps) {
  const ctx = React.useContext(RadioContext);
  if (!ctx) throw new Error("RadioGroupItem must be used inside <RadioGroup>");
  const checked = ctx.value === value;
  const off = disabled || ctx.disabled;
  const card = ctx.variant !== "default";

  return (
    <label
      data-slot="radio-group-item"
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "group/radio relative flex cursor-pointer items-start gap-3",
        off && "cursor-not-allowed opacity-50",
        card &&
          "surface rounded-xl border p-4 transition-[border-color,box-shadow,background-color] duration-200 hover:border-foreground/20",
        ctx.variant === "cards" && "has-checked:border-primary has-checked:ring-1 has-checked:ring-primary",
        ctx.variant === "gradient" && "has-checked:border-gradient has-checked:glow-sm",
        className
      )}
    >
      <input
        type="radio"
        name={ctx.name}
        value={value}
        checked={checked}
        disabled={off}
        onChange={() => ctx.setValue(value)}
        className="peer sr-only"
      />
      {card && icon ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg surface-muted text-foreground [&_svg]:size-4">{icon}</span>
      ) : null}
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-input surface-control transition-colors",
          "peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
          ctx.variant === "gradient" && "peer-checked:border-transparent peer-checked:bg-gradient",
          card && "order-last ml-auto"
        )}
      >
        <span
          className={cn(
            "size-2 scale-0 rounded-full transition-transform duration-200",
            checked && "scale-100",
            ctx.variant === "gradient" ? "bg-gradient-foreground" : "bg-primary"
          )}
        />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-medium leading-tight text-foreground">{label}</span>
        {description ? <span className="text-sm text-muted-foreground">{description}</span> : null}
      </span>
      {aside ? <span className="shrink-0 text-sm font-semibold text-foreground">{aside}</span> : null}
    </label>
  );
}
