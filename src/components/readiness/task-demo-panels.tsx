"use client";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import StatusText from "@/components/ui/status-text";
import ReadinessBadge from "@/components/readiness/readiness-badge";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import { useProcurementDemo, useProjectRecordsDemo, useReadinessDemo } from "@/components/demo/demo-project-data-provider";

import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import { equipmentStatusColors, equipmentStatusLabels, openPurchaseOrders, stockRows } from "@/demo/procurement";
import { drawingSummary, getDrawing, inspectionTypeLabels, openDefects, versionStatusColors, versionStatusLabels } from "@/demo/project-records";
import { checkColors, checkLabels } from "@/demo/readiness";
import { demoTasks } from "@/demo/tasks";
import { versionStatus } from "@/lib/project-rules";

/* Demo tabs on a live task (P6): Materials, Equipment, Drawing,
   Quality and Readiness, shown for the matching sample task. */

export type TaskDemoKind = "materials" | "equipment" | "drawing" | "quality" | "readiness";

/* Same name → that sample task; otherwise a stable sample from the id. */
export function sampleTaskFor(taskId: string, taskName: string) {
  const active = demoTasks.filter((task) => task.status !== "COMPLETED");
  const match = demoTasks.find((task) => task.name.toLowerCase() === taskName.trim().toLowerCase());

  if (match) {
    return { task: match, exact: true };
  }

  const hash = [...taskId].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);

  return { task: active[hash % active.length], exact: false };
}

export default function TaskDemoPanel({ projectId, taskId, taskName, today, kind }: { projectId: string; taskId: string; taskName: string; today: string; kind: TaskDemoKind }) {
  const { task, exact } = sampleTaskFor(taskId, taskName);
  const { state: procurement } = useProcurementDemo(projectId);
  const { state: records } = useProjectRecordsDemo(projectId);
  const readiness = useReadinessDemo(projectId, today).find((row) => row.task.id === task.id);
  const base = `/dashboard/projects/${projectId}`;
  const notice = exact
    ? `Demo data for sample task ${task.code} ${task.name}. Live task data in the other tabs is unchanged.`
    : `Demo data: this live task has no ${kind} records yet, so sample task ${task.code} ${task.name} is shown.`;

  return (
    <div className="space-y-6">
      <DemoDataNotice message={notice} />

      {kind === "materials" && (
        <Card>
          <CardHeader title="Materials" actions={<LinkButton href={`/dashboard/procurement/stock?project=${projectId}`} size="small" variant="secondary">Stock</LinkButton>} />
          {task.materials.length === 0 ? (
            <p className="text-sm text-muted">This task needs no stocked materials.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {task.materials.map((line) => {
                const material = getDemoMaterial(line.materialId);
                const row = stockRows(procurement).find((item) => item.material.id === line.materialId);
                const order = openPurchaseOrders(procurement).find((item) => item.lines.some((poLine) => poLine.materialId === line.materialId));

                return (
                  <li key={line.materialId} className="flex flex-col gap-1 py-3 first:pt-0 tablet:flex-row tablet:justify-between">
                    <span>
                      <span className="font-semibold">{material?.name}</span>: need {formatNumber(line.quantity)} {material?.unit}
                      {order && <span className="block text-muted">On order: {order.code}, expected {formatDate(order.expectedOn)}</span>}
                    </span>
                    <span className={row && row.available >= line.quantity ? "text-success" : "font-semibold text-danger"}>
                      In stock {formatNumber(row?.available ?? 0)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {kind === "equipment" && (
        <Card>
          <CardHeader title="Equipment" actions={<LinkButton href={`/dashboard/procurement/equipment?project=${projectId}`} size="small" variant="secondary">Register</LinkButton>} />
          {task.equipmentCodes.length === 0 ? (
            <p className="text-sm text-muted">No equipment is needed.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {task.equipmentCodes.map((code) => {
                const item = procurement.equipment.find((candidate) => candidate.code === code);
                const allocation = item?.allocations.find((entry) => !entry.releasedOn);

                return (
                  <li key={code} className="flex justify-between gap-3 py-3 first:pt-0">
                    <span>
                      <span className="font-semibold">{code}</span> {item?.name}
                      {allocation && <span className="block text-muted">Allocated to {allocation.taskName} until {formatDate(allocation.to)}</span>}
                    </span>
                    {item && <StatusText label={equipmentStatusLabels[item.status]} colorClass={equipmentStatusColors[item.status]} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {kind === "drawing" && (
        <Card>
          <CardHeader title="Drawing" />
          {(() => {
            const drawing = task.drawingCode ? getDrawing(records, task.drawingCode) : undefined;

            if (!drawing) {
              return <p className="text-sm text-muted">No drawing is linked.</p>;
            }

            const summary = drawingSummary(drawing);
            const latest = summary.latest!;
            const status = versionStatus(latest);

            return (
              <div className="flex flex-col gap-3 text-sm tablet:flex-row tablet:items-center tablet:justify-between">
                <span>
                  <span className="font-semibold">{drawing.code}</span> {drawing.title}
                  <span className="block text-muted">
                    Current approved: {summary.approved ? `v${summary.approved.number}` : "none"} · latest v{latest.number}{" "}
                    <StatusText label={versionStatusLabels[status]} colorClass={versionStatusColors[status]} />
                  </span>
                </span>
                <LinkButton href={`${base}/drawings/${drawing.id}`} size="small" variant="secondary">
                  Open Drawing
                </LinkButton>
              </div>
            );
          })()}
        </Card>
      )}

      {kind === "quality" && (
        <Card>
          <CardHeader
            title="Inspections and Defects"
            description={task.inspectionType ? `Required: ${inspectionTypeLabels[task.inspectionType]}` : "No inspection required"}
            actions={<LinkButton href={`${base}/inspections`} size="small" variant="secondary">Inspections</LinkButton>}
          />
          <ul className="divide-y divide-border text-sm">
            {records.inspections.filter((inspection) => inspection.taskId === task.id).map((inspection) => (
              <li key={inspection.id} className="flex justify-between gap-3 py-3 first:pt-0">
                <span>
                  {inspection.code} · {formatDate(inspection.date)} · {inspectionTypeLabels[inspection.type]}
                </span>
                <StatusText label={inspection.result === "PASS" ? "Pass" : "Fail"} colorClass={inspection.result === "PASS" ? "text-success" : "text-danger"} />
              </li>
            ))}
            {openDefects(records, task.id).map((defect) => (
              <li key={defect.id} className="py-3 text-danger">
                {defect.code} open: {defect.description}
              </li>
            ))}
          </ul>
          {records.inspections.every((inspection) => inspection.taskId !== task.id) && <p className="text-sm text-muted">No inspections recorded yet.</p>}
        </Card>
      )}

      {kind === "readiness" && readiness && (
        <Card className="space-y-4">
          <CardHeader title="Readiness" actions={<LinkButton href={`${base}/readiness`} size="small" variant="secondary">Readiness Board</LinkButton>} />
          <ReadinessBadge status={readiness.status} demo={false} />
          <ul className="divide-y divide-border text-sm">
            {readiness.checks.map((check) => (
              <li key={check.key} className="flex items-start justify-between gap-3 py-3">
                <span>
                  <span className="font-medium">{check.label}</span>
                  <span className="block text-muted">{check.detail}</span>
                </span>
                <span className={`shrink-0 font-semibold ${checkColors[check.state]}`}>{checkLabels[check.state]}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {kind === "readiness" && !readiness && <p className="text-sm text-muted">Completed tasks are not on the readiness board.</p>}
    </div>
  );
}
