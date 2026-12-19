import type { ReactNode } from "react";

import AuthNavbar from "@/components/auth/auth-navbar";
import PageContainer from "@/components/layout/page-container";

type AuthLayoutProps = {
  children: ReactNode;
};

export default function AuthLayout({
  children,
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNavbar />

      <div className="flex min-w-0 flex-1 flex-col">
        {children}
      </div>

      <footer className="border-t border-border bg-surface">
        <PageContainer spacing="compact">
          <p className="text-center text-xs text-muted tablet:text-sm">
            BuildOps Control — Construction
            Management System
          </p>
        </PageContainer>
      </footer>
    </div>
  );
}