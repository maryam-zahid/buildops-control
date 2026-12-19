import Card from "@/components/ui/card";

import { LinkButton } from "@/components/ui/button";

import type {
  DashboardFeature,
} from "@/types/dashboard.types";

type DashboardFeatureCardProps =
  DashboardFeature & {
    href?: string;
    actionLabel?: string;
  };

export default function DashboardFeatureCard({
  title,
  description,
  href,
  actionLabel = "Open",
}: DashboardFeatureCardProps) {
  return (
    <Card className="flex flex-col gap-3">
      <p
        className={`
          text-xs font-medium
          ${href ? "text-success" : "text-muted"}
        `}
      >
        {href ? "Available" : "Planned"}
      </p>

      <h3 className="break-words font-semibold">
        {title}
      </h3>

      <p className="app-description">
        {description}
      </p>

      {href && (
        <div className="mt-auto pt-2">
          <LinkButton href={href}>
            {actionLabel}
          </LinkButton>
        </div>
      )}
    </Card>
  );
}