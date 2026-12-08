"use client";
/**
 * Dialog built on the browser's native <dialog>: focus trapping, Esc to close
 * and the backdrop come for free, with no extra dependencies.
 */
import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

export type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Usually one or two <Button>s. */
  footer?: React.ReactNode;
  /** Close with Esc or by clicking outside. Default true. */
  dismissable?: boolean;
  material?: Material;
  className?: string;
};

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  dismissable = true,
  material,
  className,
}: DialogProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-slot="dialog"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissable) onOpenChange(false);
      }}
      onClose={() => {
        if (open) onOpenChange(false);
      }}
      onClick={(e) => {
        if (dismissable && e.target === e.currentTarget) onOpenChange(false);
      }}
      className={cn(
        "surface m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border p-0 text-foreground",
        "backdrop:bg-black/45 backdrop:backdrop-blur-sm open:animate-toast-in",
        materialClass(material),
        className
      )}
    >
      <div className="grid gap-4 p-6">
        {title || description ? (
          <div className="grid gap-1.5">
            {title ? (
              <h2 id={titleId} className="text-lg font-semibold leading-none">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p id={descId} className="text-sm text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        ) : null}
        {children}
        {footer ? <div className="flex flex-col-reverse gap-2 @2xl:flex-row @2xl:justify-end">{footer}</div> : null}
      </div>
    </dialog>
  );
}
