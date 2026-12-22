import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import DrawingDetail, { type DrawingParty } from "@/components/drawings/drawing-detail";

type Props = { params: Promise<{ projectId: string; drawingId: string }> };

/* AR4 Drawing Detail and Review; CL2 for the Client (approve or request changes). */
export default function DrawingPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.DRAWING_VIEW]}
      loadingLabel="Loading drawing..."
      render={async ({ project, projectId, role, userName }) => {
        const { drawingId } = await params;
        const party: DrawingParty =
          role === Role.ARCHITECT ? "ARCHITECT" : role === Role.PROJECT_MANAGER ? "PM" : role === Role.CLIENT ? "CLIENT" : "VIEWER";

        return {
          title: party === "CLIENT" ? "Drawing Approval" : "Drawing Review",
          description: project.name,
          notice: "Demo drawing review. Decisions last until you reload; nothing is saved and nobody is notified.",
          backHref: `/dashboard/projects/${projectId}/drawings`,
          backLabel: "Back to Drawings",
          body: <DrawingDetail projectId={projectId} drawingId={drawingId} party={party} userName={userName} />,
        };
      }}
    />
  );
}
