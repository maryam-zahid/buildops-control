import type { ReactNode } from "react";

import Card from "@/components/ui/card";

/* Centered empty-state card, same layout as the user directory. */

type EmptyStateProps = {
  title: string;
  description: string;
  action?: ReactNode;
};

export default function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <Card className="space-y-4 text-center">
      <h2 className="app-section-title">{title}</h2>

      <p className="app-description">{description}</p>

      {action && <div className="flex justify-center">{action}</div>}
    </Card>
  );
}
