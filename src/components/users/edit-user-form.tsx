"use client";

import { useActionState, useState } from "react";

import { updateUserAction } from "@/actions/user.actions";

import Button, {
  LinkButton,
} from "@/components/ui/button";

import FormField from "@/components/ui/form-field";

import {
  roleOptions,
  roleLabels,
} from "@/constants/roles";

import type { ActionState } from "@/types/action.types";
import type { UserListItem } from "@/types/user.types";
import type { Role } from "@/generated/prisma/enums";

type EditUserFormProps = {
  user: UserListItem;
  isCurrentUser: boolean;
};

const initialState: ActionState = {
  success: false,
  message: "",
};

export default function EditUserForm({
  user,
  isCurrentUser,
}: EditUserFormProps) {
  const boundAction = updateUserAction.bind(
    null,
    user.id
  );

  const [state, formAction, pending] =
    useActionState(
      boundAction,
      initialState
    );

  const [values, setValues] = useState({
    firstName: user.firstName,
    lastName: user.lastName,
    phoneNumber: user.phoneNumber ?? "",
    role: user.role,
  });

  function updateField<
    K extends keyof typeof values
  >(
    field: K,
    value: (typeof values)[K]
  ) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function accessibilityProps(
    field: string,
    hasDescription = false
  ) {
    const hasError =
      Boolean(state.errors?.[field]?.length);

    const describedBy = [
      hasDescription
        ? `${field}-description`
        : null,

      hasError
        ? `${field}-error`
        : null,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      "aria-invalid": hasError,

      "aria-describedby":
        describedBy || undefined,
    };
  }

  return (
    <form
      action={formAction}
      className="app-card space-y-6"
      aria-busy={pending}
    >
      {/* Server response */}

      {state.message && (
        <div
          role={state.success ? "status" : "alert"}
          className={
            state.success
              ? "rounded-lg border border-success/30 bg-success/10 p-4 text-sm text-success"
              : "rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
          }
        >
          {state.message}
        </div>
      )}

      {/* Personal information */}

      <fieldset
        disabled={pending}
        className="min-w-0 space-y-4"
      >
        <legend className="app-section-title mb-4">
          Personal Information
        </legend>

        <div className="app-form-grid">
          <FormField
            name="firstName"
            label="First Name"
            required
            errors={state.errors?.firstName}
          >
            <input
              id="firstName"
              name="firstName"
              type="text"
              value={values.firstName}
              onChange={(event) =>
                updateField(
                  "firstName",
                  event.target.value
                )
              }
              required
              minLength={2}
              maxLength={50}
              autoComplete="given-name"
              className="app-input"
              {...accessibilityProps("firstName")}
            />
          </FormField>

          <FormField
            name="lastName"
            label="Last Name"
            required
            errors={state.errors?.lastName}
          >
            <input
              id="lastName"
              name="lastName"
              type="text"
              value={values.lastName}
              onChange={(event) =>
                updateField(
                  "lastName",
                  event.target.value
                )
              }
              required
              minLength={2}
              maxLength={50}
              autoComplete="family-name"
              className="app-input"
              {...accessibilityProps("lastName")}
            />
          </FormField>

          <FormField
            name="email"
            label="Email Address"
            description="Email address cannot be changed through this form."
          >
            <input
              id="email"
              type="email"
              value={user.email}
              readOnly
              aria-describedby="email-description"
              className="app-input cursor-not-allowed opacity-70"
            />
          </FormField>

          <FormField
            name="phoneNumber"
            label="Phone Number"
            description="Optional contact number in international format."
            errors={state.errors?.phoneNumber}
          >
            <input
              id="phoneNumber"
              name="phoneNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              value={values.phoneNumber}
              onChange={(event) =>
                updateField(
                  "phoneNumber",
                  event.target.value
                )
              }
              placeholder="+923001234567"
              className="app-input"
              {...accessibilityProps(
                "phoneNumber",
                true
              )}
            />
          </FormField>
        </div>
      </fieldset>

      {/* Role and permissions */}

      <fieldset
        disabled={pending}
        className="min-w-0 space-y-4 border-t border-border pt-6"
      >
        <legend className="app-section-title">
          Role and Permissions
        </legend>

        <FormField
          name="role"
          label="Assigned Role"
          required
          description={
            isCurrentUser
              ? "You cannot change your own assigned role."
              : "Changing this role affects the user's system permissions."
          }
          errors={state.errors?.role}
        >
          {isCurrentUser ? (
            <>
              <input
                id="role"
                type="text"
                value={roleLabels[user.role]}
                readOnly
                aria-describedby="role-description"
                className="app-input cursor-not-allowed opacity-70"
              />

              <input
                type="hidden"
                name="role"
                value={user.role}
              />
            </>
          ) : (
            <select
              id="role"
              name="role"
              value={values.role}
              onChange={(event) =>
                updateField(
                  "role",
                  event.target.value as Role
                )
              }
              required
              className="app-input"
              {...accessibilityProps(
                "role",
                true
              )}
            >
              {roleOptions.map((role) => (
                <option
                  key={role.value}
                  value={role.value}
                >
                  {role.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </fieldset>

      {/* Account status */}

      <div className="space-y-2 border-t border-border pt-5">
        <p className="app-label">
          Current Account Status
        </p>

        <p
          className={
            user.isActive
              ? "font-medium text-success"
              : "font-medium text-danger"
          }
        >
          {user.isActive
            ? "Active"
            : "Inactive"}
        </p>

        <p className="app-description">
          Account status is managed separately.
        </p>
      </div>

      {/* Form actions */}

      <div className="app-form-actions">
        <LinkButton
          href="/dashboard/admin/users"
          variant="secondary"
        >
          {state.success
            ? "Back to Users"
            : "Cancel"}
        </LinkButton>

        <Button
          type="submit"
          disabled={pending}
        >
          {pending
            ? "Saving Changes..."
            : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}