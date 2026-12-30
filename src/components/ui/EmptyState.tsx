import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-dashed border-border bg-surface/70 px-4 py-10 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="mx-auto mb-4 grid size-11 grid-cols-3 gap-1 rounded-xl border border-border bg-background p-2"
      >
        <span className="rounded-[2px] bg-secondary/50" />
        <span className="rounded-[2px] bg-border" />
        <span className="rounded-[2px] bg-primary/50" />
        <span className="rounded-[2px] bg-border" />
        <span className="rounded-[2px] bg-secondary/30" />
        <span className="rounded-[2px] bg-border" />
        <span className="rounded-[2px] bg-primary/30" />
        <span className="rounded-[2px] bg-border" />
        <span className="rounded-[2px] bg-secondary/40" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {description && <p className="mx-auto mt-2 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
