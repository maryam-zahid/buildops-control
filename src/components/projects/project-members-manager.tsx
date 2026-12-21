"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  addProjectMemberAction,
  assignProjectManagerAction,
  removeProjectMemberAction,
} from "@/actions/project-member.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import { MemberNote } from "@/components/projects/project-team-list";

import { formatDate } from "@/constants/project";
import { roleLabels } from "@/constants/roles";

import type { ActionState } from "@/types/action.types";
import type {
  ProjectMemberItem,
  ProjectMembersData,
} from "@/types/project.types";

const initialState: ActionState = { success: false, message: "" };

/* Used by Administration -> Project Access -> Members and by the
   project's own Members page. Both call the same server actions. */

type ProjectMembersManagerProps = {
  data: ProjectMembersData;
};

function ProjectManagerForm({ data }: ProjectMembersManagerProps) {
  const [state, formAction, pending] = useActionState(
    assignProjectManagerAction.bind(null, data.project.id),
    initialState
  );

  const hasManager = Boolean(data.project.managerId);

  return (
    <form action={formAction} className="app-card space-y-5" aria-busy={pending}>
      <CardHeader
        title={hasManager ? "Reassign Project Manager" : "Assign Project Manager"}
        description={
          hasManager
            ? `Current Project Manager: ${data.project.managerName}. Reassigning removes their access to this project; their past work and audit history are kept.`
            : "This project has no Project Manager. Assign one so planning can start."
        }
      />

      <FormMessage state={state} />

      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <FormField
          name="managerId"
          label="Project Manager"
          required
          errors={state.errors?.managerId}
        >
          <select
            id="managerId"
            name="managerId"
            required
            defaultValue=""
            className="app-input"
            aria-invalid={Boolean(state.errors?.managerId)}
          >
            <option value="" disabled>
              {data.managerOptions.length === 0
                ? "No other active Project Manager"
                : "Select a Project Manager"}
            </option>

            {data.managerOptions.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </FormField>

        <div className="app-form-actions">
          <Button type="submit" disabled={pending || data.managerOptions.length === 0}>
            {pending ? "Saving..." : hasManager ? "Reassign Manager" : "Assign Manager"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

export default function ProjectMembersManager({ data }: ProjectMembersManagerProps) {
  const router = useRouter();

  const projectId = data.project.id;
  const { members, availableUsers } = data;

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
      <ProjectManagerForm key={data.project.managerId ?? "none"} data={data} />

      {/* Assign a user */}

      <form action={formAction} className="app-card space-y-5" aria-busy={pending}>
        <CardHeader
          title="Add Member"
          description="Add site supervisors, workers, procurement officers, architects or clients. Administrators already see every project."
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
              {pending ? "Adding..." : "Add to Project"}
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
                  <p className="text-xs text-muted">
                    Member since {formatDate(member.addedAt)}
                  </p>
                  <MemberNote member={member} />
                </div>

                <Button
                  type="button"
                  variant="danger"
                  size="small"
                  disabled={removePending || member.isClient || member.isProjectManager}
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
