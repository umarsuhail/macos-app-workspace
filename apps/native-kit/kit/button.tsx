import * as React from "react";
import { cn } from "./utils";

const variants = {
  default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  accent: "bg-accent text-accent-foreground hover:bg-accent/80",
  outline: "surface-control border border-input text-foreground hover:bg-accent hover:text-accent-foreground",
  /** Tinted with the primary color: quieter than default, louder than ghost. */
  soft: "bg-primary/10 text-primary hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/25",
  ghost: "text-foreground hover:bg-accent hover:text-accent-foreground",
  /** Always glass, whatever the app material. Great on top of <Aurora>, meshes or images. */
  glass: "material-glass surface border text-foreground hover:brightness-110 active:brightness-95",
  /** The theme's gradient. */
  gradient:
    "bg-gradient text-gradient-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(0_0_0/0.12)] hover:brightness-110 active:brightness-95",
  /** The gradient, with colored light around it. For the one action that matters most. */
  glow: "bg-gradient text-gradient-foreground glow hover:brightness-110 active:brightness-95",
  /** A band of light sweeps across the primary color. */
  shine: "shine bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
  /** See-through, with a gradient border. */
  "gradient-outline": "border-gradient surface-control border text-foreground hover:bg-accent/60",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  success: "bg-success text-success-foreground hover:bg-success/90",
  link: "text-primary underline-offset-4 hover:underline",
};

const sizes = {
  xs: "h-7 gap-1.5 px-2.5 text-xs [&_svg]:size-3.5",
  sm: "h-8 px-3 text-sm",
  default: "h-10 px-4 text-sm",
  lg: "h-11 px-6 text-base",
  xl: "h-12 rounded-lg px-7 text-base",
  icon: "size-10",
  "icon-sm": "size-8",
  "icon-lg": "size-11",
};

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export type ButtonStyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Fully rounded ends. */
  pill?: boolean;
  className?: string;
};

/**
 * The button's classes on their own — use them to style a Next.js <Link>:
 *   <Link href="/docs" className={buttonVariants({ variant: "outline" })}>Docs</Link>
 */
export function buttonVariants({ variant = "default", size = "default", pill = false, className }: ButtonStyleProps = {}) {
  return cn(
    "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium",
    "transition-[color,background-color,border-color,box-shadow,filter,transform] duration-150 active:scale-[0.98]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    pill && "rounded-full",
    variant === "link" && "h-auto px-0 active:scale-100",
    className
  );
}

export type ButtonProps = React.ComponentProps<"button"> &
  ButtonStyleProps & {
    /** Shows a spinner, disables the button and sets aria-busy. */
    loading?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  pill,
  loading = false,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      data-slot="button"
      type={type}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={buttonVariants({ variant, size, pill, className })}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      ) : null}
      {children}
    </button>
  );
}
