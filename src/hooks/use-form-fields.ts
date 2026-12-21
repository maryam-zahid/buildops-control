"use client";

import { useState, type ChangeEvent } from "react";

import type { ActionState } from "@/types/action.types";

/* Controlled form values plus the accessibility attributes used by
   the Module 1 forms (aria-invalid / aria-describedby). Controlled
   values keep user input visible after a failed submission. */

export function useFormFields<T extends Record<string, string | boolean>>(
  initialValues: T,
  state: ActionState
) {
  const [values, setValues] = useState<T>(initialValues);

  function setValue<K extends keyof T>(field: K, value: T[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function accessibility(field: string, hasDescription = false) {
    const hasError = Boolean(state.errors?.[field]?.length);

    const describedBy = [
      hasDescription ? `${field}-description` : null,
      hasError ? `${field}-error` : null,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      "aria-invalid": hasError,
      "aria-describedby": describedBy || undefined,
    };
  }

  function bind(field: keyof T & string, hasDescription = false) {
    return {
      id: field,
      name: field,
      value: String(values[field]),
      onChange: (
        event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
      ) => setValue(field, event.target.value as T[typeof field]),
      ...accessibility(field, hasDescription),
    };
  }

  function reset() {
    setValues(initialValues);
  }

  return { values, setValue, bind, accessibility, reset };
}
