import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import DrawingsList from "@/components/drawings/drawings-list";

type Props = { params: Promise<{ projectId: string }> };

/* AR3 Drawings (demo data, real project access). */
export default function DrawingsPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.DRAWING_VIEW]}
      loadingLabel="Loading drawings..."
      render={({ project, projectId, role, userName }) => ({
        title: "Drawings",
        description: `${project.name} · each version needs approval from the Project Manager and the Client.`,
        notice: "Demo drawings. Uploads, approvals and change requests last until you reload; no file is uploaded and nothing is saved.",
        body: <DrawingsList projectId={projectId} canAdd={role === Role.ARCHITECT} userName={userName} />,
      })}
    />
  );
}
