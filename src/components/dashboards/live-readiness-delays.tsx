import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ReadinessBadge from "@/components/readiness/readiness-badge";

import { getProjectReadiness } from "@/services/readiness.service";
import { getConfirmedDelaySummary, getProjectDelays } from "@/services/delays.service";

import type { ProjectOption } from "@/lib/procurement-projects";

/* ========================================
   DASHBOARD WIDGETS (live, Modules 8 and 9)
   SRS 6.8 screens: "dashboard widgets (BLOCKED aur AT RISK ki ginti)".
   PM and Site Supervisor: readiness counts for the 14-day look-ahead with
   the unevaluated-check count, the first blocked tasks, and open delays.
   Client: confirmed delays only, without internal links or owners.
======================================== */

const MAX_PROJECTS = 5;

export async function ReadinessDelayWidgets({ projects }: { projects: ProjectOption[] }) {
  const shown = projects.slice(0, MAX_PROJECTS);
  const data = await Promise.all(
    shown.map(async (project) => {
      const [readiness, delays] = await Promise.all([getProjectReadiness(project.id), getProjectDelays(project.id)]);
      return { project, readiness, delays };
    })
  );

  return (
    <Card className="space-y-5">
      <CardHeader
        title="Task Readiness and Delays"
        description="Live. Tasks not started and starting within 14 days. Materials, blocking RFIs and referenced drawings are not evaluated until those modules are live."
      />
      <ul className="space-y-5">
        {data.map(({ project, readiness, delays }) => {
          const base = `/dashboard/projects/${project.id}`;
          const blocked = readiness.rows
            .filter((row) => row.inLookAhead && row.readiness.status === "BLOCKED")
            .slice(0, 3);
          const waiting = delays.filter((delay) => delay.status === "REPORTED").length;
          const confirmed = delays.filter((delay) => delay.status === "CONFIRMED").length;

          return (
            <li key={project.id} className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex flex-col gap-2 tablet:flex-row tablet:items-start tablet:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold">{project.name}</p>
                  <p className="text-sm">
                    <span className="font-semibold text-danger">{readiness.counts.blocked} blocked</span>
                    <span className="text-muted"> · </span>
                    <span className="font-semibold text-warning">{readiness.counts.atRisk} at risk</span>
                    <span className="text-muted"> · </span>
                    <span className="text-info">{readiness.counts.liveChecksPassed} live checks passed</span>
                    <span className="text-muted">
                      {" "}
                      · {readiness.counts.fullyReady} fully ready · {readiness.counts.notEvaluatedChecks} checks not evaluated
                    </span>
                  </p>
                  <p className="text-sm text-muted">
                    Delays: {waiting} waiting for review, {confirmed} confirmed and open
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`${base}/readiness`} size="small" variant="secondary">
                    Readiness
                  </LinkButton>
                  <LinkButton href={`${base}/delays`} size="small" variant="secondary">
                    Delays
                  </LinkButton>
                </div>
              </div>
              {blocked.length > 0 && (
                <ul className="divide-y divide-border text-sm">
                  {blocked.map((row) => (
                    <li key={row.taskId} className="flex flex-col gap-1 py-2 tablet:flex-row tablet:items-start tablet:justify-between">
                      <Link href={`${base}/tasks/${row.taskId}`} className="min-w-0 hover:text-primary-text">
                        <span className="font-medium">{row.taskName}</span>
                        <span className="block break-words text-muted">{row.readiness.summary}</span>
                      </Link>
                      <ReadinessBadge
                        status={row.readiness.status}
                        label={row.readiness.label}
                        notEvaluatedCount={row.readiness.notEvaluatedCount}
                        demo={false}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {projects.length > MAX_PROJECTS && (
        <p className="text-sm text-muted">Showing the first {MAX_PROJECTS} of {projects.length} projects.</p>
      )}
    </Card>
  );
}

export async function ClientConfirmedDelays({ projects }: { projects: ProjectOption[] }) {
  const shown = projects.slice(0, MAX_PROJECTS);
  const data = await Promise.all(
    shown.map(async (project) => ({ project, delays: await getConfirmedDelaySummary(project.id) }))
  );

  return (
    <Card className="space-y-4">
      <CardHeader title="Confirmed Delays" description="Only delays the Project Manager confirmed, with the days they added to the project finish." />
      <ul className="space-y-4 text-sm">
        {data.map(({ project, delays }) => {
          const days = delays.reduce((sum, delay) => sum + Math.max(0, delay.projectImpactDays ?? 0), 0);
          return (
            <li key={project.id} className="space-y-2">
              <p className="font-semibold">
                {project.name}
                <span className="font-normal text-muted">
                  {" "}
                  · {delays.length} confirmed · {days > 0 ? `+${days} days to the finish` : "no change to the finish"}
                </span>
              </p>
              {delays.length > 0 && (
                <ul className="divide-y divide-border">
                  {delays.slice(0, 3).map((delay) => (
                    <li key={delay.id} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0">
                        {delay.code} · {delay.taskName}
                        <span className="block text-muted">{delay.causeLabel}</span>
                      </span>
                      <span className={delay.status === "RESOLVED" ? "text-success" : "text-danger"}>
                        {delay.status === "RESOLVED" ? "Resolved" : "Confirmed"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
