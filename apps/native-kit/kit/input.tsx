import * as React from "react";
import { cn } from "./utils";

const variants = {
  default: "surface-control rounded-md border border-input",
  /** A filled field without a visible border until focused. */
  filled: "surface-muted rounded-md border border-transparent focus-visible:border-input",
  /** Only a bottom line — for quiet, editorial forms. */
  underline:
    "rounded-none border-0 border-b border-input bg-transparent px-0 focus-visible:border-primary focus-visible:ring-0 focus-visible:ring-offset-0",
  /** Always glass, whatever the app material. */
  glass: "material-glass surface rounded-md border",
};

const sizes = {
  sm: "h-8 text-sm",
  default: "h-10 text-base @3xl:text-sm",
  lg: "h-12 text-base",
};

export type InputVariant = keyof typeof variants;

export type InputProps = Omit<React.ComponentProps<"input">, "size"> & {
  variant?: InputVariant;
  size?: keyof typeof sizes;
  /** Shows a red border and sets aria-invalid. */
  error?: boolean;
  /** An icon or text inside the field, before the value. */
  startIcon?: React.ReactNode;
  /** An icon, text or small button inside the field, after the value. */
  endIcon?: React.ReactNode;
  /** Classes for the wrapper that holds the icons. */
  containerClassName?: string;
};

export function Input({
  className,
  variant = "default",
  size = "default",
  error,
  type = "text",
  startIcon,
  endIcon,
  containerClassName,
  ...props
}: InputProps) {
  const field = (
    <input
      data-slot="input"
      type={type}
      aria-invalid={error || props["aria-invalid"] || undefined}
      className={cn(
        "flex w-full min-w-0 px-3 py-2 text-foreground transition-[border-color,box-shadow,background-color] duration-150",
        "placeholder:text-muted-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive",
        variants[variant],
        sizes[size],
        startIcon && (variant === "underline" ? "pl-7" : "pl-9"),
        endIcon && (variant === "underline" ? "pr-7" : "pr-9"),
        className
      )}
      {...props}
    />
  );
  if (!startIcon && !endIcon) return field;
  return (
    <div data-slot="input-container" className={cn("relative flex w-full items-center", containerClassName)}>
      {startIcon ? (
        <span
          className={cn(
            "pointer-events-none absolute flex items-center text-muted-foreground [&_svg]:size-4",
            variant === "underline" ? "left-0" : "left-3"
          )}
        >
          {startIcon}
        </span>
      ) : null}
      {field}
      {endIcon ? (
        <span
          className={cn(
            "absolute flex items-center text-muted-foreground [&_svg]:size-4",
            variant === "underline" ? "right-0" : "right-2.5"
          )}
        >
          {endIcon}
        </span>
      ) : null}
    </div>
  );
}
