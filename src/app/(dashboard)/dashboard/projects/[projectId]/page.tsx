import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getProjectProgress } from "@/services/progress.service";
import { getProjectReadiness } from "@/services/readiness.service";
import { getBaselineStatus } from "@/services/boq.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import { Role } from "@/generated/prisma/enums";
import Card, { CardHeader } from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DashboardFeatureCard from "@/components/dashboards/dashboard-feature-card";

import {
  formatDate,
  formatPercent,
  projectStatusColors,
  projectStatusLabels,
  projectTypeLabels,
} from "@/constants/project";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProjectContent({ params }: ProjectPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, Permission.PROJECT_VIEW);

  const permissions = await getEffectivePermissions(user.role);

  const can = (permission: Permission) => permissions.includes(permission);

  const [project, progress, readiness, baselines] = await Promise.all([
    getProjectById(projectId),
    can(Permission.PROGRESS_VIEW) ? getProjectProgress(projectId) : null,
    can(Permission.READINESS_VIEW) ? getProjectReadiness(projectId) : null,
    getBaselineStatus(projectId),
  ]);

  if (!project) {
    notFound();
  }

  const base = `/dashboard/projects/${projectId}`;

  const details = [
    { label: "Type", value: projectTypeLabels[project.type] },
    { label: "Location", value: project.location },
    { label: "Floors", value: String(project.floors) },
    { label: "Covered Area", value: `${project.coveredArea.toLocaleString("en-GB")} sq ft` },
    { label: "Units", value: project.units ? String(project.units) : "Not specified" },
    { label: "Project Manager", value: project.managerName ?? "Not assigned" },
    { label: "Client", value: project.clientName ?? "Not assigned" },
    { label: "Start Date", value: formatDate(project.startDate) },
    { label: "Planned End Date", value: formatDate(project.endDate) },
    { label: "Created By", value: project.createdByName },
  ];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title={project.name}
        description="Project specification, planning and verified progress."
        backHref="/dashboard/projects"
        backLabel="Back to Projects"
        actions={
          can(Permission.PROJECT_MANAGE) ? (
            <LinkButton href={`${base}/edit`} variant="secondary">
              Edit Project
            </LinkButton>
          ) : undefined
        }
      />

      {progress && (
        <StatGrid
          label="Project progress"
          statistics={[
            {
              label: "Verified Progress",
              value: formatPercent(progress.projectPercent),
              description: "Complete, supervisor-verified work only",
              tone: "success",
            },
            {
              label: "Planned Progress Today",
              value: formatPercent(progress.plannedPercentToday),
              description: "What the CPM schedule expects by today",
            },
            {
              label: "Tasks",
              value: progress.taskCounts.total,
              description: `${progress.taskCounts.completed} completed, ${progress.taskCounts.inProgress} in progress${progress.taskCounts.awaitingInspection ? `, ${progress.taskCounts.awaitingInspection} awaiting inspection` : ""}`,
            },
            readiness
              ? {
                  label: "Readiness (14 days)",
                  value: `${readiness.counts.blocked} blocked`,
                  description: `${readiness.counts.atRisk} at risk, ${readiness.counts.liveChecksPassed} live checks passed, ${readiness.counts.fullyReady} fully ready · ${readiness.counts.notEvaluatedChecks} checks not evaluated`,
                  tone: readiness.counts.blocked > 0 ? ("danger" as const) : ("warning" as const),
                }
              : {
                  label: "Critical Tasks",
                  value: progress.taskCounts.critical,
                  description: "Tasks on the critical path",
                  tone: "danger" as const,
                },
          ]}
        />
      )}

      {baselines.legacyWithoutCostBaseline && (
        <div role="alert" className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm">
          <p className="font-semibold">Cost baseline not approved</p>
          <p>This project is running without a Client-approved BOQ. The Project Manager prepares the BOQ and the Client approves and locks it. Existing work and data are not affected.</p>
        </div>
      )}

      {project.status === "PLANNING" && (!baselines.scheduleApproved || !baselines.costLocked) && (
        <div role="status" className="rounded-lg border border-info/30 bg-info/10 p-4 text-sm">
          <p className="font-semibold">Becomes active when both baselines are approved</p>
          <p>
            Schedule baseline (plan approval): {baselines.scheduleApproved ? "approved" : "not yet"} · Cost baseline (Client locks the BOQ):{" "}
            {baselines.costLocked ? "approved" : baselines.boqStatus === "SUBMITTED" ? "waiting for the Client" : "not yet"}
          </p>
        </div>
      )}

      <Card>
        <CardHeader
          title="Project Specification"
          actions={
            <StatusText
              label={projectStatusLabels[project.status]}
              colorClass={projectStatusColors[project.status]}
            />
          }
        />

        <dl className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          {details.map((detail) => (
            <div key={detail.label} className="min-w-0">
              <dt className="app-description">{detail.label}</dt>
              <dd className="break-words text-sm font-medium">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <section className="space-y-4">
        <h2 className="app-section-title">Project Workspace</h2>

        <div className="app-grid">
          {can(Permission.TASK_VIEW) && (
            <DashboardFeatureCard
              title="Work Breakdown and Tasks"
              description="Phases, tasks, dependencies, assignments and CPM results."
              href={`${base}/tasks`}
              actionLabel="Open Tasks"
            />
          )}

          {can(Permission.TASK_VIEW) && (
            <DashboardFeatureCard
              title="Schedule and Gantt Chart"
              description="Planned dates, critical path and verified progress per task."
              href={`${base}/schedule`}
              actionLabel="Open Schedule"
            />
          )}

          {can(Permission.PROGRESS_VIEW) && (
            <DashboardFeatureCard
              title="Progress Monitoring"
              description="Verified progress by phase and floor, and the planned vs verified S-curve."
              href={`${base}/progress`}
              actionLabel="Open Progress"
            />
          )}

          {(can(Permission.COST_VIEW) || can(Permission.BOQ_APPROVE)) && (
            <DashboardFeatureCard
              title="BOQ and Estimated Cost"
              description={user.role === Role.CLIENT ? "Review and approve the BOQ (cost baseline) and see approved budget changes." : "Bill of quantities with rate analysis, estimated cost, versions and budget changes."}
              href={`${base}/boq`}
              actionLabel="Open BOQ"
            />
          )}

          {can(Permission.DRAWING_VIEW) && (
            <DashboardFeatureCard
              title={user.role === Role.CLIENT ? "Drawing Approvals" : "Drawings"}
              description="Drawing versions with Project Manager and Client approval and revision history. Demo data."
              href={`${base}/drawings`}
              actionLabel="Open Drawings"
            />
          )}

          {can(Permission.QUALITY_VIEW) && (
            <DashboardFeatureCard
              title="Inspections, Defects and RFIs"
              description="Checklist inspections, defects with re-inspection, and requests for information. Demo data."
              href={user.role === Role.ARCHITECT ? `${base}/rfis` : `${base}/inspections`}
              actionLabel={user.role === Role.ARCHITECT ? "Open RFIs" : "Open Quality"}
            />
          )}

          {can(Permission.READINESS_VIEW) && (
            <DashboardFeatureCard
              title="Task Readiness"
              description="Ready, at-risk and blocked tasks with the record behind each blocker (live)."
              href={`${base}/readiness`}
              actionLabel="Open Readiness"
            />
          )}

          {can(Permission.DELAY_VIEW) && (
            <DashboardFeatureCard
              title="Delay Reports"
              description="Reported delays, their linked causes, the PM review and schedule impact."
              href={`${base}/delays`}
              actionLabel="Open Delays"
            />
          )}

          {can(Permission.COST_VIEW) && (user.role === Role.PROJECT_MANAGER || user.role === Role.SYSTEM_ADMIN) && (
            <DashboardFeatureCard
              title="Costs, Client Billing and Reports"
              description="Labour and other costs, client invoices and the five cost reports. Demo data."
              href={`${base}/cost-reports`}
              actionLabel="Open Cost Reports"
            />
          )}

          {user.role === Role.CLIENT && (
            <DashboardFeatureCard
              title="Invoices and Payments"
              description="Milestone invoices and your recorded payments. Demo data."
              href={`${base}/invoices`}
              actionLabel="Open Invoices"
            />
          )}

          {can(Permission.SITE_REPORT_VIEW) && (
            <DashboardFeatureCard
              title="Site Reports"
              description="Worker progress reports with photo evidence, verification results, supervisor feedback, delays and daily site reports."
              href={`${base}/reports`}
              actionLabel="Open Site Reports"
            />
          )}

          <DashboardFeatureCard
            title="Project Members"
            description={
              can(Permission.PROJECT_MEMBER_MANAGE)
                ? "Assign the Project Manager and add or remove project members."
                : "The project team and each member's role."
            }
            href={`${base}/members`}
            actionLabel={can(Permission.PROJECT_MEMBER_MANAGE) ? "Manage Members" : "View Team"}
          />

          <DashboardFeatureCard
            title="Client Requirements"
            description="Room-wise requirements and specifications with revision history."
            href={`${base}/requirements`}
            actionLabel="Open Requirements"
          />
        </div>
      </section>
    </div>
  );
}

export default function ProjectPage({ params }: ProjectPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading project..." />}>
          <ProjectContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
