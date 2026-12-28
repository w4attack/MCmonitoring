"use client";

import type { ComponentPropsWithRef } from "react";
import { Field, fieldControlClasses } from "./Field";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className, required, ...props }: InputProps) {
  return (
    <Field id={id} label={label} required={required} error={error} hint={hint}>
      {({ id: fieldId, describedBy, invalid }) => (
        <input
          id={fieldId}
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
