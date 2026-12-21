import Card, { CardHeader } from "@/components/ui/card";

import { formatDate } from "@/constants/project";
import { roleLabels } from "@/constants/roles";

import type {
  ProjectMemberItem,
  ProjectMembersData,
} from "@/types/project.types";

/* Marks the project's manager and client in member lists. */

export function MemberNote({ member }: { member: ProjectMemberItem }) {
  if (member.isProjectManager) {
    return (
      <p className="text-xs font-semibold text-primary-text">Project Manager</p>
    );
  }

  if (member.isClient) {
    return <p className="text-xs font-semibold text-info">Project Client</p>;
  }

  return null;
}

/* Read-only team list for project members who do not manage membership. */

export default function ProjectTeamList({ data }: { data: ProjectMembersData }) {
  return (
    <Card className="space-y-5">
      <CardHeader
        title="Project Team"
        description="Project membership is managed by the administrator. Task-level worker assignment is done from each task."
      />

      {data.members.length === 0 ? (
        <p className="app-description">No members assigned yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {data.members.map((member) => (
            <li
              key={member.userId}
              className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0"
            >
              <p className="break-words font-semibold">
                {member.firstName} {member.lastName}
              </p>
              <p className="break-all text-sm text-muted">
                {roleLabels[member.role]} · {member.email}
                {!member.isActive && <span className="text-danger"> · Inactive</span>}
              </p>
              <p className="text-xs text-muted">
                Member since {formatDate(member.addedAt)}
              </p>
              <MemberNote member={member} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
