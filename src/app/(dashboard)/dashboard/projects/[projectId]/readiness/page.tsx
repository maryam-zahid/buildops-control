import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import ReadinessBoard from "@/components/readiness/readiness-board";

type Props = { params: Promise<{ projectId: string }> };

/* E1 Readiness Board (demo data from the shared project state). */
export default function ReadinessPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.READINESS_VIEW]}
      loadingLabel="Loading readiness..."
      render={({ project, projectId, today }) => ({
        title: "Task Readiness",
        description: `${project.name} · six checks per task: predecessors, materials, drawing, RFIs, equipment and quality.`,
        notice: "Demo readiness for sample tasks, calculated from this session's demo stock, purchase orders, drawings, RFIs, equipment and defects. Changes on those screens update this board.",
        body: <ReadinessBoard projectId={projectId} today={today} />,
      })}
    />
  );
}
