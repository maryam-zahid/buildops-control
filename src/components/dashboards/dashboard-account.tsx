import Card, {
  CardHeader,
} from "@/components/ui/card";

import { roleLabels } from "@/constants/roles";

import type {
  DashboardProps,
} from "@/types/dashboard.types";

export default function DashboardAccount({
  user,
}: DashboardProps) {
  return (
    <Card>
      <CardHeader
        title="Your Account"
        description="Your registered application information."
      />

      <dl className="app-form-grid">
        <div className="space-y-1">
          <dt className="app-description">
            Full Name
          </dt>

          <dd className="break-words font-medium">
            {user.firstName} {user.lastName}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="app-description">
            Email Address
          </dt>

          <dd className="break-all font-medium">
            {user.email}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="app-description">
            Assigned Role
          </dt>

          <dd className="font-medium">
            {roleLabels[user.role]}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="app-description">
            Account Status
          </dt>

          <dd className="font-medium text-success">
            Active
          </dd>
        </div>
      </dl>
    </Card>
  );
}