import { getWorkerSummary } from "@/services/dashboard.service";

import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "My Tasks",
    description:
      "View construction tasks assigned specifically to you.",
    href: "/dashboard/site/my-tasks",
    actionLabel: "Open My Tasks",
  },
  {
    title: "Task Deadlines",
    description:
      "Review planned completion dates for your assigned work.",
    href: "/dashboard/site/my-tasks",
    actionLabel: "View Deadlines",
  },
  {
    title: "Submit Progress",
    description:
      "Submit completed work quantities for supervisor verification.",
    href: "/dashboard/site/my-tasks",
    actionLabel: "Submit Progress",
  },
  {
    title: "Work Evidence",
    description:
      "Upload photographs and supporting evidence of completed work.",
    href: "/dashboard/site/submissions",
    actionLabel: "View Evidence",
  },
  {
    title: "Submission History",
    description:
      "Review previous progress submissions and supervisor feedback.",
    href: "/dashboard/site/submissions",
    actionLabel: "Open History",
  },
  {
    title: "Report Issues",
    description:
      "Report problems affecting your assigned construction work.",
  },
];

export default async function WorkerDashboard({
  user,
}: DashboardProps) {
  const summary = await getWorkerSummary();

  return (
    <RoleWorkspace
      user={user}
      title="Worker Dashboard"
      description="View assigned work and submit construction progress."
      welcomeDescription="Complete your assigned tasks, submit work evidence and report site issues to your supervisor."
      features={features}
      statistics={[
        { label: "Open Tasks", value: summary.assignedTasks, description: "Assigned and not completed" },
        { label: "Awaiting Review", value: summary.waitingReview, description: "Waiting for your supervisor" },
        { label: "Evidence Requested", value: summary.evidenceRequested, description: "Add photos to continue", tone: "warning" },
        { label: "Verified Reports", value: summary.verifiedReports, description: "Counted in progress", tone: "success" },
      ]}
    />
  );
}