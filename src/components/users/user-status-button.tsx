"use client";

import {
  useState,
  useTransition,
} from "react";

import { useRouter } from "next/navigation";

import Button from "@/components/ui/button";

import ConfirmationDialog from "@/components/ui/confirmation-dialog";

import {
  updateUserStatusAction,
} from "@/actions/user.actions";

import type {
  UserListItem,
} from "@/types/user.types";

type UserStatusButtonProps = {
  user: UserListItem;
  isCurrentUser: boolean;
  fullWidth?: boolean;
};

export default function UserStatusButton({
  user,
  isCurrentUser,
  fullWidth = false,
}: UserStatusButtonProps) {
  const router = useRouter();

  const [open, setOpen] =
    useState(false);

  const [pending, startTransition] =
    useTransition();

  const [message, setMessage] =
    useState("");

  const [success, setSuccess] =
    useState(false);

  const nextStatus = !user.isActive;

  const fullName =
    `${user.firstName} ${user.lastName}`;

  const actionLabel = user.isActive
    ? "Deactivate"
    : "Activate";

  function handleConfirm() {
    setMessage("");

    startTransition(async () => {
      try {
        const result =
          await updateUserStatusAction(
            user.id,
            nextStatus
          );

        setSuccess(result.success);

        setMessage(result.message);

        setOpen(false);

        if (result.success) {
          router.refresh();
        }
      } catch {
        setSuccess(false);

        setMessage(
          "Unable to complete the request. Please try again."
        );

        setOpen(false);
      }
    });
  }

  if (isCurrentUser) {
    return (
      <p className="text-xs text-muted">
        Own account protected
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-2">
      <Button
        type="button"
        variant={
          user.isActive
            ? "danger"
            : "primary"
        }
        size="small"
        fullWidth={fullWidth}
        disabled={pending}
        onClick={() => {
          setMessage("");
          setOpen(true);
        }}
      >
        {actionLabel}
      </Button>

      {message && (
        <p
          role={
            success
              ? "status"
              : "alert"
          }
          className={
            success
              ? "max-w-xs break-words text-xs text-success"
              : "max-w-xs break-words text-xs text-danger"
          }
        >
          {message}
        </p>
      )}

      <ConfirmationDialog
        open={open}
        title={`${actionLabel} User`}
        description={
          user.isActive
            ? `Are you sure you want to deactivate ${fullName}? This user will no longer be able to access BuildOps Control. Existing records will be preserved.`
            : `Are you sure you want to activate ${fullName}? This user will regain access according to their assigned role.`
        }
        confirmLabel={
          user.isActive
            ? "Confirm Deactivation"
            : "Confirm Activation"
        }
        pendingLabel={
          user.isActive
            ? "Deactivating..."
            : "Activating..."
        }
        variant={
          user.isActive
            ? "danger"
            : "primary"
        }
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}