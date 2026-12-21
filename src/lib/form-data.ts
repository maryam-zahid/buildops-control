/* Read FormData values as plain strings for Zod parsing. */

export function formText(formData: FormData, key: string): string {
  const value = formData.get(key);

  return typeof value === "string" ? value : "";
}

export function formFiles(formData: FormData, key: string): File[] {
  return formData
    .getAll(key)
    .filter(
      (value): value is File =>
        typeof value === "object" && value !== null && "arrayBuffer" in value && value.size > 0
    );
}

export function formFields<const K extends string>(
  formData: FormData,
  keys: readonly K[]
): Record<K, string> {
  return Object.fromEntries(
    keys.map((key) => [key, formText(formData, key)])
  ) as Record<K, string>;
}
