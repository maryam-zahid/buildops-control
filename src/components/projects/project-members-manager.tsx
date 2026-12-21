"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  addProjectMemberAction,
  removeProjectMemberAction,
} from "@/actions/project-member.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import { roleLabels } from "@/constants/roles";

import type { ActionState } from "@/types/action.types";
import type { ProjectMemberItem, UserOption } from "@/types/project.types";

const initialState: ActionState = { success: false, message: "" };

type ProjectMembersManagerProps = {
  projectId: string;
  members: ProjectMemberItem[];
  availableUsers: UserOption[];
};

function MemberNote({ member }: { member: ProjectMemberItem }) {
  if (member.isClient) {
    return <p className="text-xs text-muted">Project client</p>;
  }

  if (member.isCreator) {
    return <p className="text-xs text-muted">Created this project</p>;
  }

  return null;
}

export default function ProjectMembersManager({
  projectId,
  members,
  availableUsers,
}: ProjectMembersManagerProps) {
  const router = useRouter();

  const [state, formAction, pending] = useActionState(
    addProjectMemberAction.bind(null, projectId),
    initialState
  );

  const [removing, setRemoving] = useState<ProjectMemberItem | null>(null);
  const [removeMessage, setRemoveMessage] = useState<ActionState>(initialState);
  const [removePending, startTransition] = useTransition();

  function confirmRemove() {
    if (!removing) {
      return;
    }

    startTransition(async () => {
      const result = await removeProjectMemberAction(projectId, removing.userId);

      setRemoveMessage(result);
      setRemoving(null);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* Assign a user */}

      <form action={formAction} className="app-card space-y-5" aria-busy={pending}>
        <CardHeader
          title="Assign User"
          description="Only active users can be assigned. Administrators already see every project."
        />

        <FormMessage state={state} />

        <fieldset disabled={pending} className="min-w-0 space-y-4">
          <FormField
            name="userId"
            label="User"
            required
            errors={state.errors?.userId}
          >
            <select
              id="userId"
              name="userId"
              required
              defaultValue=""
              className="app-input"
              aria-invalid={Boolean(state.errors?.userId)}
            >
              <option value="" disabled>
                {availableUsers.length === 0
                  ? "Every active user is already assigned"
                  : "Select a user"}
              </option>

              {availableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({roleLabels[user.role]})
                </option>
              ))}
            </select>
          </FormField>

          <div className="app-form-actions">
            <Button type="submit" disabled={pending || availableUsers.length === 0}>
              {pending ? "Assigning..." : "Assign to Project"}
            </Button>
          </div>
        </fieldset>
      </form>

      {/* Current members */}

      <Card className="space-y-5">
        <CardHeader
          title="Project Members"
          description="Members can open this project according to their role permissions."
        />

        <FormMessage state={removeMessage} />

        {members.length === 0 ? (
          <p className="app-description">No members assigned yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 tablet:flex-row tablet:items-center tablet:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="break-words font-semibold">
                    {member.firstName} {member.lastName}
                  </p>
                  <p className="break-all text-sm text-muted">
                    {roleLabels[member.role]} · {member.email}
                    {!member.isActive && (
                      <span className="text-danger"> · Inactive</span>
                    )}
                  </p>
                  <MemberNote member={member} />
                </div>

                <Button
                  type="button"
                  variant="danger"
                  size="small"
                  disabled={removePending || member.isClient}
                  onClick={() => {
                    setRemoveMessage(initialState);
                    setRemoving(member);
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmationDialog
        open={removing !== null}
        title="Remove Project Member"
        description={
          removing
            ? `Remove ${removing.firstName} ${removing.lastName} from this project? They will lose access to its records. Their past activity is kept.`
            : ""
        }
        confirmLabel="Confirm Removal"
        pendingLabel="Removing..."
        variant="danger"
        pending={removePending}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
