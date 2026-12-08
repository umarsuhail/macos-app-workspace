import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

const variants = {
  default: { box: "", title: "text-foreground", body: "text-muted-foreground" },
  destructive: { box: "border-destructive/60 bg-linear-to-br from-destructive/15 to-destructive/5", title: "text-destructive", body: "text-foreground" },
  success: { box: "border-success/60 bg-linear-to-br from-success/15 to-success/5", title: "text-success", body: "text-foreground" },
  warning: { box: "border-warning/70 bg-linear-to-br from-warning/20 to-warning/5", title: "text-foreground", body: "text-foreground" },
  info: { box: "border-info/60 bg-linear-to-br from-info/15 to-info/5", title: "text-info", body: "text-foreground" },
};

export type AlertProps = Omit<React.ComponentProps<"div">, "title"> & {
  variant?: keyof typeof variants;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  material?: Material;
};

export function Alert({ variant = "default", title, description, icon, material, children, className, ...props }: AlertProps) {
  const v = variants[variant];
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn("surface flex w-full gap-3 rounded-xl border p-4 [&>svg]:size-4 [&>svg]:translate-y-0.5", materialClass(material), v.box, className)}
      {...props}
    >
      {icon}
      <div className="grid flex-1 gap-1">
        {title ? <div className={cn("font-medium leading-none tracking-tight", v.title)}>{title}</div> : null}
        {description ? <div className={cn("text-sm", v.body)}>{description}</div> : null}
        {children}
      </div>
    </div>
  );
}
