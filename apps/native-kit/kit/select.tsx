"use client";
/**
 * Select — pick one option from a list. Options can have an icon and a
 * description. Keyboard: arrows open and move, typing a letter jumps, Enter picks.
 *
 *   <Select
 *     aria-label="Framework"
 *     placeholder="Pick a framework"
 *     value={framework}
 *     onValueChange={setFramework}
 *     options={[{ value: "next", label: "Next.js" }, { value: "expo", label: "Expo" }]}
 *   />
 */
import * as React from "react";
import { Popover, PopoverContent, PopoverTrigger, usePopover } from "./popover";
import { cn } from "./utils";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
};

const triggerVariants = {
  default: "surface-control border border-input",
  filled: "surface-muted border border-transparent",
  glass: "material-glass surface border",
  ghost: "border border-transparent hover:bg-accent",
};

const sizes = { sm: "h-8 text-sm", default: "h-10 text-sm", lg: "h-12 text-base" };

export type SelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  variant?: keyof typeof triggerVariants;
  size?: keyof typeof sizes;
  disabled?: boolean;
  /** Submits the value with a form. */
  name?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  contentClassName?: string;
};

const OPTION = '[role="option"]:not([aria-disabled="true"])';

export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select…",
  variant = "default",
  size = "default",
  disabled,
  name,
  id,
  className,
  contentClassName,
  ...aria
}: SelectProps) {
  const [inner, setInner] = React.useState(defaultValue);
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current);
  const choose = (v: string) => {
    if (value === undefined) setInner(v);
    onValueChange?.(v);
  };

  return (
    <Popover>
      <SelectTrigger
        id={id}
        disabled={disabled}
        className={cn(triggerVariants[variant], sizes[size], className)}
        {...aria}
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2">
            {selected.icon}
            <span className="truncate">{selected.label}</span>
          </span>
        ) : (
          <span className="truncate text-muted-foreground">{placeholder}</span>
        )}
      </SelectTrigger>
      <PopoverContent
        role="listbox"
        align="start"
        offset={6}
        matchWidth
        initialFocus={`[aria-selected="true"], ${OPTION}`}
        onKeyDown={(e) => {
          const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(OPTION));
          const i = items.indexOf(document.activeElement as HTMLElement);
          let next = -1;
          if (e.key === "ArrowDown") next = Math.min(items.length - 1, i + 1);
          else if (e.key === "ArrowUp") next = Math.max(0, i - 1);
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = items.length - 1;
          else if (e.key.length === 1 && /\S/.test(e.key)) {
            const k = e.key.toLowerCase();
            const order = [...items.slice(i + 1), ...items.slice(0, i + 1)];
            const hit = order.find((el) => el.textContent?.trim().toLowerCase().startsWith(k));
            if (hit) next = items.indexOf(hit);
          }
          if (next < 0 || !items[next]) return;
          e.preventDefault();
          items[next].focus();
        }}
        className={cn("p-1", contentClassName)}
      >
        {options.map((o) => (
          <SelectItem key={o.value} option={o} selected={o.value === current} onChoose={choose} />
        ))}
      </PopoverContent>
      {name ? <input type="hidden" name={name} value={current ?? ""} /> : null}
    </Popover>
  );
}

function SelectTrigger({ className, children, ...props }: React.ComponentProps<"button">) {
  const { show } = usePopover();
  return (
    <PopoverTrigger
      role="combobox"
      aria-haspopup="listbox"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          show();
        }
      }}
      className={cn(
        "flex w-full min-w-0 items-center justify-between gap-2 rounded-md px-3 text-left text-foreground transition-[border-color,box-shadow,background-color]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50 data-[state=open]:ring-2 data-[state=open]:ring-ring/40",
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
        className="size-4 shrink-0 text-muted-foreground"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
      </svg>
    </PopoverTrigger>
  );
}

function SelectItem({ option, selected, onChoose }: { option: SelectOption; selected: boolean; onChoose: (v: string) => void }) {
  const { close } = usePopover();
  const pick = () => {
    if (option.disabled) return;
    onChoose(option.value);
    close();
  };
  return (
    <div
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      aria-disabled={option.disabled || undefined}
      onPointerMove={(e) => e.currentTarget.focus()}
      onClick={pick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick();
        }
      }}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors [&_svg]:size-4 [&_svg]:shrink-0",
        "focus:bg-accent focus:text-accent-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50"
      )}
    >
      {option.icon}
      <span className="grid min-w-0 flex-1">
        <span className="truncate">{option.label}</span>
        {option.description ? <span className="truncate text-xs text-muted-foreground">{option.description}</span> : null}
      </span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("size-4 text-primary", !selected && "invisible")}
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </div>
  );
}
