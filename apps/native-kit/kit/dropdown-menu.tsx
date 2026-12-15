"use client";
/**
 * DropdownMenu — a menu of actions under a button. Arrow keys, Home/End and
 * typing a letter move through the items; Enter picks; Esc closes.
 *
 *   <DropdownMenu>
 *     <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>Options</DropdownMenuTrigger>
 *     <DropdownMenuContent>
 *       <DropdownMenuLabel>Account</DropdownMenuLabel>
 *       <DropdownMenuItem shortcut="⌘P" onSelect={openProfile}>Profile</DropdownMenuItem>
 *       <DropdownMenuSeparator />
 *       <DropdownMenuItem variant="destructive">Sign out</DropdownMenuItem>
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 */
import * as React from "react";
import { Popover, PopoverContent, PopoverTrigger, usePopover, type PopoverContentProps, type PopoverProps } from "./popover";
import { cn } from "./utils";

const ITEM = '[role^="menuitem"]:not([aria-disabled="true"])';

export function DropdownMenu(props: PopoverProps) {
  return <Popover {...props} />;
}

export function DropdownMenuTrigger(props: React.ComponentProps<"button">) {
  return <PopoverTrigger aria-haspopup="menu" {...props} />;
}

export function DropdownMenuContent({ className, align = "start", onKeyDown, ...props }: PopoverContentProps) {
  return (
    <PopoverContent
      role="menu"
      align={align}
      initialFocus={ITEM}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(ITEM));
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLElement);
        let next = -1;
        if (e.key === "ArrowDown") next = (i + 1) % items.length;
        else if (e.key === "ArrowUp") next = (i - 1 + items.length) % items.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = items.length - 1;
        else if (e.key.length === 1 && /\S/.test(e.key)) {
          const k = e.key.toLowerCase();
          const order = [...items.slice(i + 1), ...items.slice(0, i + 1)];
          const hit = order.find((el) => el.textContent?.trim().toLowerCase().startsWith(k));
          if (hit) next = items.indexOf(hit);
        }
        if (next < 0) return;
        e.preventDefault();
        items[next].focus();
      }}
      className={cn("min-w-48 p-1", className)}
      {...props}
    />
  );
}

const itemBase =
  "flex w-full cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground " +
  "focus:bg-accent focus:text-accent-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50";

export type DropdownMenuItemProps = Omit<React.ComponentProps<"button">, "onSelect"> & {
  icon?: React.ReactNode;
  /** Keyboard shortcut shown on the right, e.g. "⌘K". */
  shortcut?: string;
  variant?: "default" | "destructive";
  /** Called when picked with a click or Enter. The menu closes afterwards. */
  onSelect?: () => void;
  /** Keep the menu open after picking. */
  keepOpen?: boolean;
};

export function DropdownMenuItem({
  icon,
  shortcut,
  variant = "default",
  onSelect,
  keepOpen,
  disabled,
  className,
  children,
  onClick,
  ...props
}: DropdownMenuItemProps) {
  const { close } = usePopover();
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      data-variant={variant}
      onPointerMove={(e) => e.currentTarget.focus()}
      onClick={(e) => {
        onClick?.(e);
        if (disabled) return;
        onSelect?.();
        if (!keepOpen) close();
      }}
      className={cn(
        itemBase,
        variant === "destructive" && "text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive",
        className
      )}
      {...props}
    >
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {shortcut ? <span className="ml-auto pl-4 text-xs tracking-widest text-muted-foreground">{shortcut}</span> : null}
    </button>
  );
}

export type DropdownMenuCheckboxItemProps = Omit<DropdownMenuItemProps, "onSelect" | "icon" | "variant"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/** An item with a check mark that toggles. Stays open, so several can be changed in a row. */
export function DropdownMenuCheckboxItem({ checked, onCheckedChange, shortcut, disabled, className, children, ...props }: DropdownMenuCheckboxItemProps) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      onPointerMove={(e) => e.currentTarget.focus()}
      onClick={() => !disabled && onCheckedChange(!checked)}
      className={cn(itemBase, className)}
      {...props}
    >
      <span className="flex size-4 items-center justify-center">
        {checked ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="!text-foreground">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : null}
      </span>
      <span className="flex-1 truncate">{children}</span>
      {shortcut ? <span className="ml-auto pl-4 text-xs tracking-widest text-muted-foreground">{shortcut}</span> : null}
    </button>
  );
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("px-2 py-1.5 text-xs font-medium text-muted-foreground", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="separator" className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />;
}
