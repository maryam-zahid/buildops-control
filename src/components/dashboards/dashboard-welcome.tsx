import Card from "@/components/ui/card";

import { roleLabels } from "@/constants/roles";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

type DashboardWelcomeProps = {
  user: DashboardUser;
  description: string;
};

export default function DashboardWelcome({
  user,
  description,
}: DashboardWelcomeProps) {
  return (
    <Card className="space-y-3">
      <p className="text-sm font-semibold text-primary-text">
        {roleLabels[user.role]}
      </p>

      <h2 className="break-words text-2xl font-bold desktop:text-3xl">
        Welcome, {user.firstName} {user.lastName}
      </h2>

      <p className="app-description">
        {description}
      </p>
    </Card>
  );
}