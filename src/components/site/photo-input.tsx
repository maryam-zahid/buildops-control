"use client";

import { useState } from "react";

import FormField from "@/components/ui/form-field";

const MAX_FILES = 3;
const MAX_SIZE = 3 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/* Photo picker with a client-side check (the server validates again). */

export default function PhotoInput({
  errors,
  label = "Work Photos",
}: {
  errors?: string[];
  label?: string;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  function check(files: FileList | null) {
    const list = Array.from(files ?? []);

    setCount(list.length);

    if (list.length > MAX_FILES) {
      setProblem(`Select no more than ${MAX_FILES} photos.`);
    } else if (list.some((file) => !TYPES.includes(file.type))) {
      setProblem("Photos must be JPG, PNG or WEBP images.");
    } else if (list.some((file) => file.size > MAX_SIZE)) {
      setProblem("Each photo must be 3 MB or smaller.");
    } else {
      setProblem(null);
    }
  }

  const allErrors = [...(errors ?? []), ...(problem ? [problem] : [])];

  return (
    <FormField
      name="photos"
      label={label}
      required
      description={`At least 1 and up to ${MAX_FILES} photos (JPG, PNG or WEBP, 3 MB each). On a phone you can take them with the camera.${count ? ` Selected: ${count}.` : ""}`}
      errors={allErrors.length ? allErrors : undefined}
    >
      <input
        id="photos"
        name="photos"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        required
        onChange={(event) => check(event.target.files)}
        aria-invalid={allErrors.length > 0}
        aria-describedby={`photos-description${allErrors.length ? " photos-error" : ""}`}
        className="app-input file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary-foreground"
      />
    </FormField>
  );
}
