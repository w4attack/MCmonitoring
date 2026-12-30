import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "neutral" | "success" | "offline" | "warning" | "info" | "gold";

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border-border bg-background/60 text-muted",
  success: "border-primary/40 bg-primary/10 text-primary",
  offline: "border-offline/40 bg-offline/10 text-offline",
  warning: "border-warning/40 bg-warning/10 text-warning",
  info: "border-secondary/40 bg-secondary/10 text-secondary",
  gold: "border-gold/40 bg-gold/10 text-gold",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}

export type ServerStatus = "online" | "offline" | "unknown";

const statusConfig: Record<ServerStatus, { label: string; variant: BadgeVariant }> = {
  online: { label: "Онлайн", variant: "success" },
  offline: { label: "Офлайн", variant: "offline" },
  unknown: { label: "Нет данных", variant: "neutral" },
};

export function StatusBadge({ status, className }: { status: ServerStatus; className?: string }) {
  const config = statusConfig[status];
  return (
    <Badge variant={config.variant} className={cn("rounded-full", className)}>
      <span
        className={cn(
          "size-1.5 rounded-full bg-current",
          status === "online" && "status-pulse",
        )}
        aria-hidden="true"
      />
      {config.label}
    </Badge>
  );
}
