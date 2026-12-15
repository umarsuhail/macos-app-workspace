import * as React from "react";
import { cn } from "./utils";

const containers = {
  default: "",
  /** Alternate rows are tinted. */
  striped: "",
  /** In a card with a border. */
  bordered: "rounded-xl border border-border",
  /** In a glass card. */
  glass: "material-glass surface rounded-xl border",
};

export type TableProps = React.ComponentProps<"table"> & {
  variant?: keyof typeof containers;
  /** Tighter rows for data-dense screens. */
  density?: "default" | "compact";
  containerClassName?: string;
};

export function Table({ variant = "default", density = "default", className, containerClassName, ...props }: TableProps) {
  return (
    <div
      data-slot="table-container"
      data-variant={variant}
      data-density={density}
      className={cn("group/table relative w-full overflow-auto", containers[variant], containerClassName)}
    >
      <table data-slot="table" className={cn("w-full caption-bottom border-collapse text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b [&_tr]:hover:bg-transparent", className)} {...props} />;
}

export function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return <tfoot data-slot="table-footer" className={cn("border-t border-border bg-muted/40 font-medium", className)} {...props} />;
}

export function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border transition-colors hover:bg-muted/40 data-[state=selected]:bg-muted",
        "group-data-[variant=striped]/table:even:bg-muted/35",
        className
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 whitespace-nowrap px-4 text-left align-middle text-xs font-medium uppercase tracking-wider text-muted-foreground",
        "group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-3",
        className
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn("px-4 py-3 align-middle group-data-[density=compact]/table:px-3 group-data-[density=compact]/table:py-1.5", className)}
      {...props}
    />
  );
}

export function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return <caption data-slot="table-caption" className={cn("mt-3 text-sm text-muted-foreground", className)} {...props} />;
}
