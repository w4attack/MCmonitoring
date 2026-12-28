"use client";

import type { ComponentPropsWithRef } from "react";
import { Field, fieldControlClasses } from "./Field";

export interface SelectProps extends ComponentPropsWithRef<"select"> {
  label: string;
  error?: string;
  hint?: string;
}

export function Select({ label, error, hint, id, className, required, children, ...props }: SelectProps) {
  return (
    <Field id={id} label={label} required={required} error={error} hint={hint}>
      {({ id: fieldId, describedBy, invalid }) => (
        <select
          id={fieldId}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={fieldControlClasses(invalid, className)}
          {...props}
        >
          {children}
        </select>
      )}
    </Field>
  );
}
