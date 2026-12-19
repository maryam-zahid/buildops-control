"use client";

import {
  useActionState,
  useLayoutEffect,
  useState,
} from "react";
import { createUserAction } from "@/actions/user.actions";
import type { ActionState } from "@/types/action.types";
import { Role } from "@/generated/prisma/enums";

import Button, {
  LinkButton,
} from "@/components/ui/button";

import FormField from "@/components/ui/form-field";
import Card from "@/components/ui/card";

const initialState: ActionState = {
  success: false,
  message: "",
};

const roleLabels: Record<Role, string> = {
  SYSTEM_ADMIN: "System Administrator",
  PROJECT_MANAGER: "Project Manager",
  SITE_SUPERVISOR: "Site Supervisor",
  WORKER: "Worker",
  PROCUREMENT_OFFICER: "Procurement / Store Officer",
  ARCHITECT: "Architect",
  CLIENT: "Client",
};

export default function CreateUserForm() {
  const [formKey, setFormKey] = useState(0);

  useLayoutEffect(() => {
    return () => {
      setFormKey((previous) => previous + 1);
    };
  }, []);

  return (
    <CreateUserFormContent key={formKey} />
  );
}

function CreateUserFormContent() {
  const [state, formAction, isPending] =
    useActionState(createUserAction, initialState);

  const [showPassword, setShowPassword] =
    useState(false);

  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    role: "",
  });

  function updateField(
    field: keyof typeof values,
    value: string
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
    const hasError = Boolean(
      state.errors?.[field]?.length
    );

    const descriptions = [
      hasDescription ? `${field}-description` : "",
      hasError ? `${field}-error` : "",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      "aria-invalid": hasError,
      "aria-describedby": descriptions || undefined,
    };
  }

  if (state.success) {
    return (
      <Card className="space-y-5">
        <div
          role="status"
          className="space-y-3"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-2xl text-success">
            ✓
          </div>

          <h2 className="text-xl font-bold text-success desktop:text-2xl">
            User created successfully
          </h2>

          <p className="app-description">
            The authentication account and application
            user record have been created successfully.
          </p>
        </div>

        <LinkButton href="/dashboard/admin/users">
          Return to User Management
        </LinkButton>
      </Card>
    );
  }

  return (
    <form
      action={formAction}
      className="app-card space-y-6 desktop:space-y-8"
      aria-busy={isPending}
    >
      {state.message && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-danger"
        >
          {state.message}
        </div>
      )}

      {/* Personal information */}

      <fieldset
        disabled={isPending}
        className="min-w-0 space-y-5"
      >
        <legend className="app-section-title">
          Personal Information
        </legend>

        <p className="app-description">
          Enter the new user&apos;s personal
          and contact information.
        </p>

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
              required
              minLength={2}
              maxLength={50}
              autoComplete="given-name"
              className="app-input"
              placeholder="Enter first name"
              value={values.firstName}
              onChange={(event) =>
                updateField(
                  "firstName",
                  event.target.value
                )
              }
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
              required
              minLength={2}
              maxLength={50}
              autoComplete="family-name"
              className="app-input"
              placeholder="Enter last name"
              value={values.lastName}
              onChange={(event) =>
                updateField(
                  "lastName",
                  event.target.value
                )
              }
              {...accessibilityProps("lastName")}
            />
          </FormField>

          <FormField
            name="email"
            label="Email Address"
            required
            errors={state.errors?.email}
          >
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              className="app-input"
              placeholder="user@example.com"
              value={values.email}
              onChange={(event) =>
                updateField(
                  "email",
                  event.target.value
                )
              }
              {...accessibilityProps("email")}
            />
          </FormField>

          <FormField
            name="phoneNumber"
            label="Phone Number (Optional)"
            description="Include the country code, for example +92."
            errors={state.errors?.phoneNumber}
          >
            <input
              id="phoneNumber"
              name="phoneNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              className="app-input"
              placeholder="+923001234567"
              value={values.phoneNumber}
              onChange={(event) =>
                updateField(
                  "phoneNumber",
                  event.target.value
                )
              }
              {...accessibilityProps(
                "phoneNumber",
                true
              )}
            />
          </FormField>
        </div>
      </fieldset>

      {/* Account security */}

      <div className="border-t border-border pt-6">
        <fieldset
          disabled={isPending}
          className="min-w-0 space-y-5"
        >
          <legend className="app-section-title">
            Account Security
          </legend>

          <p className="app-description">
            Configure the initial login credentials
            for the new account.
          </p>

          <FormField
            name="password"
            label="Initial Password"
            required
            description="Use a strong, unique password of at least 15 characters. Share it securely with the account owner."
            errors={state.errors?.password}
          >
            <div className="relative">
              <input
                id="password"
                name="password"
                type={
                  showPassword ? "text" : "password"
                }
                required
                minLength={15}
                maxLength={128}
                autoComplete="new-password"
                className="app-input pr-20"
                placeholder="Enter initial password"
                {...accessibilityProps(
                  "password",
                  true
                )}
              />

              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                onClick={() =>
                  setShowPassword(
                    (previous) => !previous
                  )
                }
                className="absolute inset-y-0 right-0 min-w-16 rounded-r-lg px-3 text-sm font-semibold text-primary"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </FormField>
        </fieldset>
      </div>

      {/* Role and permissions */}

      <div className="border-t border-border pt-6">
        <fieldset
          disabled={isPending}
          className="min-w-0 space-y-5"
        >
          <legend className="app-section-title">
            Role and Permissions
          </legend>

          <p className="app-description">
            Assign the user&apos;s primary system role.
          </p>

          <FormField
            name="role"
            label="Assign Role"
            required
            description="The selected role determines the user's application permissions."
            errors={state.errors?.role}
          >
            <select
              id="role"
              name="role"
              required
              className="app-input"
              value={values.role}
              onChange={(event) =>
                updateField(
                  "role",
                  event.target.value
                )
              }
              {...accessibilityProps("role", true)}
            >
              <option value="" disabled>
                Select a role
              </option>

              {Object.values(Role).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </FormField>
        </fieldset>
      </div>

      {/* Form actions */}

      <div className="app-form-actions">
        <LinkButton
          href="/dashboard/admin/users"
          variant="secondary"
        >
          Cancel
        </LinkButton>

        <Button
          type="submit"
          disabled={isPending}
        >
          {isPending
            ? "Creating User..."
            : "Create User"}
        </Button>
      </div>
    </form>
  );
}