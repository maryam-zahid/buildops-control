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
  },
  {
    title: "Task Deadlines",
    description:
      "Review planned completion dates for your assigned work.",
  },
  {
    title: "Submit Progress",
    description:
      "Submit completed work quantities for supervisor verification.",
  },
  {
    title: "Work Evidence",
    description:
      "Upload photographs and supporting evidence of completed work.",
  },
  {
    title: "Submission History",
    description:
      "Review previous progress submissions and supervisor feedback.",
  },
  {
    title: "Report Issues",
    description:
      "Report problems affecting your assigned construction work.",
  },
];

export default function WorkerDashboard({
  user,
}: DashboardProps) {
  return (
    <RoleWorkspace
      user={user}
      title="Worker Dashboard"
      description="View assigned work and submit construction progress."
      welcomeDescription="Complete your assigned tasks, submit work evidence and report site issues to your supervisor."
      features={features}
    />
  );
}