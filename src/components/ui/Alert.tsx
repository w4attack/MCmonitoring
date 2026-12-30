import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AlertVariant = "info" | "success" | "warning" | "error";

const variantClasses: Record<AlertVariant, string> = {
  info: "border-secondary/30 border-l-4 border-l-secondary bg-secondary/10 text-secondary",
  success: "border-primary/30 border-l-4 border-l-primary bg-primary/10 text-primary",
  warning: "border-warning/30 border-l-4 border-l-warning bg-warning/10 text-warning",
  error: "border-offline/30 border-l-4 border-l-offline bg-offline/10 text-offline",
};

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
  children?: ReactNode;
}

export function Alert({ variant = "info", title, className, children, ...props }: AlertProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("rounded-xl border px-4 py-3 text-sm", variantClasses[variant], className)}
      {...props}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(title && "mt-1", "text-foreground/90")}>{children}</div>}
    </div>
  );
}
