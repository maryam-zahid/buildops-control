import { Suspense, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";

import type { Role } from "@/generated/prisma/enums";

import { requirePagePermission, requirePageAllPermissions } from "@/lib/permissions";
import { requirePageProjectAccess } from "@/lib/project-access";
import { loadProcurementProjects, type ProjectOption } from "@/lib/procurement-projects";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { todayInPakistan } from "@/lib/dates";
import type { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import ProjectPicker from "@/components/procurement/project-picker";

/* ========================================
   PAGE FRAMES FOR DEMO SCREENS
   Both frames keep the real security checks: permission keys,
   project membership (requirePageProjectAccess / getProjects) and
   optional role limits. Only the page body uses demo data.
======================================== */

type PageUser = Awaited<ReturnType<typeof requirePagePermission>>;

export type DemoPageResult = {
  title: string;
  description?: string;
  notice: string;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
  nav?: ReactNode;
  body: ReactNode;
};

export type DemoPageContext = {
  user: PageUser;
  userName: string;
  role: Role;
  today: string;
  can: (permission: Permission) => boolean;
};

function Frame({ result }: { result: DemoPageResult }) {
  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <PageHeader
        title={result.title}
        description={result.description}
        backHref={result.backHref}
        backLabel={result.backLabel}
        actions={result.actions}
      />
      {result.nav}
      <DemoDataNotice message={result.notice} />
      {result.body}
    </div>
  );
}

async function contextFor(user: PageUser): Promise<DemoPageContext> {
  const permissions = await getEffectivePermissions(user.role);

  return {
    user,
    userName: `${user.firstName} ${user.lastName}`,
    role: user.role,
    today: todayInPakistan(),
    can: (permission) => permissions.includes(permission),
  };
}

function guardRoles(role: Role, allowedRoles?: readonly Role[]) {
  if (allowedRoles && !allowedRoles.includes(role)) {
    redirect("/access-denied");
  }
}

/* ---------- Project-scoped screen: /dashboard/projects/[projectId]/... ---------- */

export type ProjectDemoContext = DemoPageContext & {
  projectId: string;
  project: NonNullable<Awaited<ReturnType<typeof getProjectById>>>;
};

type ProjectDemoPageProps = {
  params: Promise<{ projectId: string }>;
  permissions: readonly Permission[];
  allowedRoles?: readonly Role[];
  loadingLabel: string;
  render: (context: ProjectDemoContext) => DemoPageResult | Promise<DemoPageResult>;
};

async function ProjectDemoContent({ params, permissions, allowedRoles, render }: ProjectDemoPageProps) {
  const { projectId } = await params;
  const user = await requirePageProjectAccess(projectId, permissions);

  guardRoles(user.role, allowedRoles);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  const result = await render({ ...(await contextFor(user)), projectId, project });

  return <Frame result={{ backHref: `/dashboard/projects/${projectId}`, backLabel: "Back to Project", ...result }} />;
}

export function ProjectDemoPage(props: ProjectDemoPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label={props.loadingLabel} />}>
          <ProjectDemoContent {...props} />
        </Suspense>
      </PageContainer>
    </main>
  );
}

/* ---------- Cross-project screen with a project picker (?project=) ---------- */

export type PickerDemoContext = DemoPageContext & {
  projectId: string;
  projects: ProjectOption[];
  query: Record<string, string | undefined>;
};

type PickerDemoPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
  permissions: readonly Permission[];
  allowedRoles?: readonly Role[];
  loadingLabel: string;
  showPicker?: boolean;
  render: (context: PickerDemoContext) => DemoPageResult | Promise<DemoPageResult>;
};

async function PickerDemoContent({ searchParams, permissions, allowedRoles, showPicker = true, render }: PickerDemoPageProps) {
  const user =
    permissions.length === 1 ? await requirePagePermission(permissions[0]) : await requirePageAllPermissions([...permissions]);

  guardRoles(user.role, allowedRoles);

  const query = await searchParams;
  const { projects, selected } = await loadProcurementProjects(query.project);

  if (!selected) {
    return (
      <Frame
        result={{
          title: "No projects",
          notice: "Demo screens show data for a project you are a member of.",
          body: <EmptyState title="No projects" description="You are not a member of any project yet." />,
        }}
      />
    );
  }

  const result = await render({ ...(await contextFor(user)), projectId: selected.id, projects, query });

  return (
    <Frame
      result={{
        ...result,
        nav: (
          <>
            {result.nav}
            {showPicker && projects.length > 1 && <ProjectPicker projects={projects} selectedId={selected.id} />}
          </>
        ),
      }}
    />
  );
}

export function PickerDemoPage(props: PickerDemoPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label={props.loadingLabel} />}>
          <PickerDemoContent {...props} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
