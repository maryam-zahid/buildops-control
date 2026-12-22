import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { RfiDetail } from "@/components/quality/rfis";

import type { RfiParty } from "@/types/project-records.types";

type Props = { params: Promise<{ projectId: string; rfiId: string }> };

const parties: Partial<Record<Role, RfiParty>> = {
  [Role.SITE_SUPERVISOR]: "Site Supervisor",
  [Role.PROJECT_MANAGER]: "Project Manager",
  [Role.ARCHITECT]: "Architect",
};

/* Q4 RFI Detail: answer (assignee), close or follow-up (requester). */
export default function RfiPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      loadingLabel="Loading RFI..."
      render={async ({ project, projectId, role, userName, today }) => {
        const { rfiId } = await params;

        return {
          title: "RFI Detail",
          description: project.name,
          notice: "Demo RFI. Answers and status changes last until you reload; nothing is saved.",
          backHref: `/dashboard/projects/${projectId}/rfis`,
          backLabel: "Back to RFIs",
          body: <RfiDetail projectId={projectId} rfiId={decodeURIComponent(rfiId)} role={parties[role] ?? null} userName={userName} today={today} />,
        };
      }}
    />
  );
}
