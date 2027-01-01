import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import {
  getTaskDetails,
  getTaskManagementOptions,
} from "@/services/tasks.service";
import { getHoldPointPanel } from "@/services/inspections.service";
import { getTaskReadiness } from "@/services/readiness.service";
import { getTaskEquipment } from "@/services/equipment.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import ProgressBar from "@/components/ui/progress-bar";
import StatusText from "@/components/ui/status-text";
import DependencyManager from "@/components/tasks/dependency-manager";
import TaskTeamManager from "@/components/tasks/task-team-manager";
import TaskEquipmentManager from "@/components/tasks/task-equipment-manager";
import PhotoGallery from "@/components/site/photo-gallery";
import TaskTabs from "@/components/tasks/task-tabs";
import HoldPointPanel from "@/components/tasks/hold-point-panel";
import ReadinessBadge from "@/components/readiness/readiness-badge";
import ReadinessChecks from "@/components/readiness/readiness-checks";
import TaskDemoPanel, { type TaskDemoKind } from "@/components/readiness/task-demo-panels";
import { todayInPakistan } from "@/lib/dates";

import { Role } from "@/generated/prisma/enums";

import {
  formatDate,
  formatQuantity,
  reportStatusColors,
  reportStatusLabels,
  taskPriorityColors,
  taskPriorityLabels,
  taskStatusColors,
  taskStatusLabels,
} from "@/constants/project";

const demoTabs: { key: TaskDemoKind; label: string }[] = [
  { key: "materials", label: "Materials" },
  { key: "drawing", label: "Drawing" },
  { key: "quality", label: "Quality" },
];

type TaskPageProps = {
  params: Promise<{ projectId: string; taskId: string }>;
};

async function TaskContent({ params }: TaskPageProps) {
  const { projectId, taskId } = await params;

  const user = await requirePageProjectAccess(projectId, Permission.TASK_VIEW);

  const [task, options, permissions, holdPoint, readiness, equipment] = await Promise.all([
    getTaskDetails(projectId, taskId),
    getTaskManagementOptions(projectId, taskId),
    getEffectivePermissions(user.role),
    getHoldPointPanel(projectId, taskId),
    getTaskReadiness(projectId, taskId),
    getTaskEquipment(projectId, taskId),
  ]);

  if (!task || !equipment) {
    notFound();
  }

  const canManage = permissions.includes(Permission.TASK_MANAGE);

  // Supervisors may assign workers only on tasks they supervise.
  const canAssignWorkers =
    permissions.includes(Permission.TASK_ASSIGN) &&
    (user.role !== Role.SITE_SUPERVISOR || task.supervisorId === user.id);

  const overview = [
    { label: "Phase", value: task.phaseName },
    { label: "Floor / Zone", value: [task.floor, task.zone].filter(Boolean).join(" / ") || "Not specified" },
    { label: "Duration", value: `${task.durationDays} days` },
    { label: "Planned Effort", value: String(task.plannedEffort) },
    { label: "Planned Quantity", value: formatQuantity(task.plannedQuantity, task.unit) },
    { label: "Verified Quantity", value: formatQuantity(task.verifiedQuantity, task.unit) },
    { label: "Planned Start", value: formatDate(task.plannedStart) },
    { label: "Planned Finish", value: formatDate(task.plannedEnd) },
    {
      label: "Baseline",
      value: task.baselineStart ? `${formatDate(task.baselineStart)} – ${formatDate(task.baselineEnd)}` : "Plan not approved",
    },
    { label: "Actual Start", value: task.actualStart ? formatDate(task.actualStart) : "Not started" },
    { label: "Actual Finish", value: task.actualFinish ? formatDate(task.actualFinish) : "Not finished" },
    { label: "Hold-point Inspection", value: task.requiresHoldPoint ? "Required" : "Not required" },
    { label: "Drawing Reference", value: task.drawingReference ?? "Not specified" },
  ];

  const cpm = [
    { label: "Early Start (ES)", value: task.earlyStart },
    { label: "Early Finish (EF)", value: task.earlyFinish },
    { label: "Late Start (LS)", value: task.lateStart },
    { label: "Late Finish (LF)", value: task.lateFinish },
    { label: "Total Float", value: task.totalFloat },
  ];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title={task.name}
        description={`${task.projectName} · ${task.phaseName}`}
        backHref={`/dashboard/projects/${projectId}/tasks`}
        backLabel="Back to Tasks"
        actions={
          canManage ? (
            <LinkButton href={`/dashboard/projects/${projectId}/tasks/${taskId}/edit`} variant="secondary">
              Edit Task
            </LinkButton>
          ) : undefined
        }
      />

      <TaskTabs
        tabs={[
          {
            key: "overview",
            label: "Overview",
            content: (
              <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
        <Card className="space-y-5 desktop:col-span-2">
          <CardHeader
            title="Overview"
            actions={
              <div className="flex flex-wrap gap-3 text-sm">
                <StatusText label={taskStatusLabels[task.status]} colorClass={taskStatusColors[task.status]} />
                <StatusText
                  label={`${taskPriorityLabels[task.priority]} priority`}
                  colorClass={taskPriorityColors[task.priority]}
                />
              </div>
            }
          />

          <ProgressBar value={task.progressPercent} label="Verified progress" />

          <dl className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
            {overview.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="app-description">{item.label}</dt>
                <dd className="break-words text-sm font-medium">{item.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Critical Path"
            description="Days from the project start date."
          />

          <p className={`text-sm font-semibold ${task.isCritical ? "text-danger" : "text-success"}`}>
            {task.isCritical
              ? "On the critical path: any delay delays the project."
              : `Not critical: can slip ${task.totalFloat ?? 0} days.`}
          </p>

          <dl className="space-y-3">
            {cpm.map((item) => (
              <div key={item.label} className="flex justify-between gap-3 text-sm">
                <dt className="text-muted">{item.label}</dt>
                <dd className="font-semibold tabular-nums">{item.value ?? "-"}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      {holdPoint && <HoldPointPanel projectId={projectId} taskId={taskId} data={holdPoint} />}
              </div>
            ),
          },
          {
            key: "dependencies",
            label: "Dependencies",
            content: (
      <DependencyManager
        projectId={projectId}
        taskId={taskId}
        predecessors={task.predecessors}
        successors={task.successors}
        taskOptions={options.taskOptions}
        canManage={canManage}
      />

            ),
          },
          {
            key: "team",
            label: "Team",
            content: (
      <>
      <TaskTeamManager
        projectId={projectId}
        taskId={taskId}
        supervisorId={task.supervisorId}
        supervisorName={task.supervisorName}
        assignments={task.assignments}
        supervisors={options.supervisors}
        workers={options.workers}
        canSetSupervisor={canManage}
        canAssignWorkers={canAssignWorkers}
      />
      <div className="mt-6">
        <TaskEquipmentManager
          projectId={projectId}
          taskId={taskId}
          panel={equipment}
          canAllocate={permissions.includes(Permission.EQUIPMENT_ALLOCATE) && task.status !== "COMPLETED"}
        />
      </div>
      </>

            ),
          },
          {
            key: "progress",
            label: "Progress",
            content: (
      <Card className="space-y-5">
        <CardHeader
          title="Progress Reports"
          description="Worker submissions and supervisor decisions for this task."
        />

        {task.reports.length === 0 ? (
          <p className="app-description">No progress has been reported yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {task.reports.map((report) => (
              <li key={report.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {report.workerName} · {formatDate(report.workDate)}
                    </p>
                    <p className="text-sm text-muted">
                      Reported {formatQuantity(report.quantity, task.unit)}
                      {report.verifiedQuantity !== null &&
                        ` · verified ${formatQuantity(report.verifiedQuantity, task.unit)}`}
                    </p>
                  </div>
                  <StatusText
                    label={reportStatusLabels[report.status]}
                    colorClass={reportStatusColors[report.status]}
                  />
                </div>

                {report.feedback && (
                  <p className="text-sm">
                    <span className="text-muted">Supervisor feedback: </span>
                    {report.feedback}
                  </p>
                )}

                <PhotoGallery
                  photos={report.photoIds.map((id) => ({ id }))}
                  label={`Evidence from ${report.workerName}`}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
            ),
          },
          {
            key: "readiness",
            label: "Readiness",
            content: (
      <Card className="space-y-4">
        <CardHeader
          title="Task Readiness"
          description="Live checks before work starts. Every blocker shows the record that causes it."
          actions={
            readiness ? (
              <ReadinessBadge
                status={readiness.readiness.status}
                label={readiness.readiness.label}
                notEvaluatedCount={readiness.readiness.notEvaluatedCount}
                demo={false}
              />
            ) : undefined
          }
        />
        {readiness ? (
          <>
            <p className="break-words text-sm">{readiness.readiness.summary}</p>
            <ReadinessChecks
              projectId={projectId}
              taskId={taskId}
              result={readiness.readiness}
              linkable={user.role !== Role.WORKER}
            />
          </>
        ) : (
          <p className="text-sm text-muted">This task is completed, so readiness is no longer checked.</p>
        )}
      </Card>
            ),
          },
          ...demoTabs.map((tab) => ({
            key: tab.key,
            label: `${tab.label} (demo)`,
            content: <TaskDemoPanel projectId={projectId} taskId={taskId} taskName={task.name} today={todayInPakistan()} kind={tab.key} />,
          })),
        ]}
      />
    </div>
  );
}

export default function TaskPage({ params }: TaskPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading task..." />}>
          <TaskContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
