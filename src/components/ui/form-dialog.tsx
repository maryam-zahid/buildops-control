"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";

import Button from "@/components/ui/button";

/* Modal dialog with a form body, built on the native <dialog>
   like ConfirmationDialog. The caller validates in onSubmit. */

type FormDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  submitLabel: string;
  children: ReactNode;
  onSubmit: () => void;
  onCancel: () => void;
};

export default function FormDialog({
  open,
  title,
  description,
  submitLabel,
  children,
  onSubmit,
  onCancel,
}: FormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh]
        w-[calc(100%-2rem)]
        max-w-lg
        overflow-y-auto
        rounded-xl
        border border-border
        bg-surface
        p-5
        text-foreground
        shadow-xl
        backdrop:bg-black/70
        tablet:p-6
      "
    >
      {open && (
        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <h2 id={titleId} className="text-xl font-semibold">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="app-description">
                {description}
              </p>
            )}
          </div>

          <div className="space-y-4">{children}</div>

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit">{submitLabel}</Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
