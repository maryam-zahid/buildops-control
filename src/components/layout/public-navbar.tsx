import Link from "next/link";

import PageContainer from "@/components/layout/page-container";
import { LinkButton } from "@/components/ui/button";

export default function PublicNavbar() {
  return (
    <header
      className="
        navigation-theme
        border-b border-border
        bg-surface
      "
    >
      <PageContainer spacing="compact">
        <nav
          aria-label="Main navigation"
          className="flex min-w-0 items-center justify-between gap-4"
        >
          <Link href="/" className="min-w-0">
            <p className="text-lg font-bold leading-tight text-primary tablet:text-xl">
              BuildOps Control
            </p>

            <p className="mt-1 hidden text-xs text-muted tablet:block">
              Construction Management System
            </p>
          </Link>

          <div className="shrink-0">
            <LinkButton
              href="/sign-in"
              variant="primary"
            >
              Sign In
            </LinkButton>
          </div>
        </nav>
      </PageContainer>
    </header>
  );
}