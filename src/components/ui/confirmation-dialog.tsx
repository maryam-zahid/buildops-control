"use client";

import {
  useEffect,
  useId,
  useRef,
} from "react";

import Button from "@/components/ui/button";

type ConfirmationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "danger";
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel = "Processing...",
  variant = "primary",
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();

        if (!pending) {
          onCancel();
        }
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh]
        w-[calc(100%-2rem)]
        max-w-md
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
      <div className="space-y-5">
        <div className="space-y-3">
          <h2
            id={titleId}
            className="text-xl font-semibold"
          >
            {title}
          </h2>

          <p
            id={descriptionId}
            className="app-description"
          >
            {description}
          </p>
        </div>

        <div
          className="
            flex flex-col-reverse gap-3
            border-t border-border pt-5
            tablet:flex-row
            tablet:justify-end
          "
        >
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={onCancel}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant={variant}
            disabled={pending}
            onClick={onConfirm}
          >
            {pending
              ? pendingLabel
              : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}