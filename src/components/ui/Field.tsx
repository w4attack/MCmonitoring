"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function fieldControlClasses(invalid: boolean, className?: string): string {
  return cn(
    "min-h-11 w-full rounded-xl border bg-background/80 px-3.5 py-2 text-sm text-foreground placeholder:text-muted/60 transition-colors hover:border-muted/60 focus:border-secondary disabled:cursor-not-allowed disabled:opacity-50",
    invalid ? "border-offline" : "border-border",
    className,
  );
}

export interface FieldRenderProps {
  id: string;
  describedBy?: string;
  invalid: boolean;
}

export interface FieldProps {
  id?: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: (props: FieldRenderProps) => ReactNode;
}

export function Field({
  id: providedId,
  label,
  required,
  error,
  hint,
  className,
  children,
}: FieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-offline" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-offline">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
