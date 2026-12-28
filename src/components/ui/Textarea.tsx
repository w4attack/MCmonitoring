"use client";

import type { ComponentPropsWithRef } from "react";
import { Field, fieldControlClasses } from "./Field";

export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  label: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, id, className, required, rows = 4, ...props }: TextareaProps) {
  return (
    <Field id={id} label={label} required={required} error={error} hint={hint}>
      {({ id: fieldId, describedBy, invalid }) => (
        <textarea
          id={fieldId}
          rows={rows}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={fieldControlClasses(invalid, className)}
          {...props}
        />
      )}
    </Field>
  );
}
