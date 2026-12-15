import type { ReactNode } from "react";

import { LinkButton } from "@/components/ui/button";

type PageHeaderProps = {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
};

export default function PageHeader({
  title,
  description,
  backHref,
  backLabel = "Go Back",
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-6 space-y-5 desktop:mb-8">
      {backHref && (
        <div className="flex">
          <LinkButton
            href={backHref}
            variant="secondary"
            size="default"
          >
            {backLabel}
          </LinkButton>
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-4 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="min-w-0 space-y-2">
          <h1
            className="
              break-words font-bold tracking-tight
              text-foreground text-2xl
              tablet:text-[28px]
              desktop:text-3xl
              wide:text-[32px]
            "
          >
            {title}
          </h1>

          {description && (
            <p className="app-description max-w-3xl">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex w-full flex-col gap-3 tablet:w-auto tablet:shrink-0 tablet:flex-row tablet:flex-wrap">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}