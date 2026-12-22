import type { ReactNode } from "react";

import FormField from "@/components/ui/form-field";

/* Small controlled inputs wrapped in FormField, for demo forms. */

type BaseProps = {
  name: string;
  label: string;
  required?: boolean;
  description?: string;
  error?: string;
};

const describedBy = (name: string, description?: string, error?: string) =>
  [description && `${name}-description`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;

export function TextInput({
  name,
  label,
  required,
  description,
  error,
  value,
  onChange,
  type = "text",
  placeholder,
  min,
  max,
  step,
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number" | "date" | "tel";
  placeholder?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
}) {
  return (
    <FormField name={name} label={label} required={required} description={description} errors={error ? [error] : undefined}>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        inputMode={type === "number" ? "decimal" : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, description, error)}
        onChange={(event) => onChange(event.target.value)}
        className="app-input"
      />
    </FormField>
  );
}

export function SelectInput({
  name,
  label,
  required,
  description,
  error,
  value,
  onChange,
  options,
  placeholder,
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <FormField name={name} label={label} required={required} description={description} errors={error ? [error] : undefined}>
      <select
        id={name}
        name={name}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, description, error)}
        onChange={(event) => onChange(event.target.value)}
        className="app-input"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

export function TextArea({
  name,
  label,
  required,
  description,
  error,
  value,
  onChange,
  rows = 3,
}: BaseProps & { value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <FormField name={name} label={label} required={required} description={description} errors={error ? [error] : undefined}>
      <textarea
        id={name}
        name={name}
        rows={rows}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, description, error)}
        onChange={(event) => onChange(event.target.value)}
        className="app-input min-h-24"
      />
    </FormField>
  );
}

/* Red summary line shown under a form when it has errors. */
export function FormErrorSummary({ show, children }: { show: boolean; children?: ReactNode }) {
  if (!show) {
    return null;
  }

  return (
    <p role="alert" className="text-sm font-medium text-danger">
      {children ?? "Please correct the highlighted fields."}
    </p>
  );
}
