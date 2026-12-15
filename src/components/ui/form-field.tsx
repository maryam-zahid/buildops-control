import type { ReactNode } from "react";

type FormFieldProps = {
  name: string;
  label: string;
  required?: boolean;
  description?: string;
  errors?: string[];
  children: ReactNode;
};

export default function FormField({
  name,
  label,
  required = false,
  description,
  errors,
  children,
}: FormFieldProps) {
  return (
    <div className="min-w-0 space-y-2">
      <label
        htmlFor={name}
        className="app-label"
      >
        {label}

        {required && (
          <span
            className="ml-1 text-danger"
            aria-hidden="true"
          >
            *
          </span>
        )}
      </label>

      {children}

      {description && (
        <p
          id={`${name}-description`}
          className="app-description"
        >
          {description}
        </p>
      )}

      {errors && errors.length > 0 && (
        <p
          id={`${name}-error`}
          role="alert"
          className="break-words text-sm text-danger"
        >
          {errors.join(" ")}
        </p>
      )}
    </div>
  );
}