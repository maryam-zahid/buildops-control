import test from "node:test";
import assert from "node:assert/strict";

// End-to-end Module 8 (readiness) and Module 9 (delays) through the real
// services and PostgreSQL. Run with: npm run test:integration
// (needs a *_test database with migrations applied).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/verification.service")),
  ...(await import("@/services/progress-reports.service")),
  ...(await import("@/services/inspections.service")),
  ...(await import("@/services/tasks.service")),
  ...(await import("@/services/schedule.service")),
  ...(await import("@/services/site-issues.service")),
  ...(await import("@/services/readiness.service")),
  ...(await import("@/services/delays.service")),
};
type TestUser = { id: string; role: string };
const as = (user: TestUser) => {
  (globalThis as typeof globalThis & { __testUser?: TestUser }).__testUser = user;
};

await prisma.$executeRawUnsafe("TRUNCATE users, projects, audit_logs CASCADE");
const mk = (role: string, n: string) => prisma.user.create({ data: { clerkId: n, firstName: n, lastName: "T", email: `${n}@t.pk`, role: role as "WORKER" } });
const admin = await mk("SYSTEM_ADMIN", "admin");
const pm = await mk("PROJECT_MANAGER", "pm");
const sup = await mk("SITE_SUPERVISOR", "sup");
const worker = await mk("WORKER", "worker");
const worker2 = await mk("WORKER", "worker2");

const today = new Date();
const ymd = today.toISOString().slice(0, 10);
const project = await prisma.project.create({ data: { name: "Ali Residency", type: "RESIDENTIAL", location: "Isb", floors: 2, coveredArea: 3000, startDate: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 3)), endDate: new Date(Date.UTC(today.getUTCFullYear() + 1, 0, 1)), createdById: admin.id } });
for (const u of [pm, sup, worker, worker2]) await prisma.projectMember.create({ data: { projectId: project.id, userId: u.id, addedById: admin.id } });
const pid = project.id;

const ids: Record<string, string> = { steel: "", pour: "", tank: "", walls: "" };
const photo = () => [new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1])], "p.jpg", { type: "image/jpeg" })];

async function submitAndVerify(taskId: string, qty: number) {
  as(worker);
  const rep = await svc.submitProgress({ taskId, workDate: ymd, quantity: String(qty), note: "", delayReason: "" }, photo());
  as(sup);
  await svc.reviewProgressReport({ reportId: rep.id, decision: "VERIFY", verifiedQuantity: "", feedback: "" });
}

const row = async (taskId: string) => {
  as(pm);
  const board = await svc.getProjectReadiness(pid);
  return board.rows.find((item) => item.taskId === taskId);
};
const check = (r: Awaited<ReturnType<typeof row>>, key: string) => r?.readiness.checks.find((c) => c.key === key);

test("setup: steel (hold point) -> pour -> walls, standalone tank; plan approved", async () => {
  as(pm);
  const phase = await svc.createPhase(pid, { name: "Foundation" });
  const f = (name: string, hold: boolean, days = "2") => ({ phaseId: phase.id, name, floor: "", zone: "", priority: "MEDIUM", durationDays: days, plannedEffort: days, plannedQuantity: "100", unit: "kg", requiresHoldPoint: hold ? "on" : "", drawingReference: name === "Water tank" ? "P-01" : "" });
  ids.steel = (await svc.createTask(pid, f("Footing steel", true))).id;
  ids.pour = (await svc.createTask(pid, f("Foundation pour", false, "1"))).id;
  ids.walls = (await svc.createTask(pid, f("Plinth walls", false, "4"))).id;
  ids.tank = (await svc.createTask(pid, f("Water tank", false, "3"))).id;
  await svc.addDependency(pid, { taskId: ids.pour, predecessorId: ids.steel });
  await svc.addDependency(pid, { taskId: ids.walls, predecessorId: ids.pour });
  for (const id of Object.values(ids)) await svc.setTaskSupervisor(pid, { taskId: id, supervisorId: sup.id });
  as(sup);
  for (const id of [ids.steel, ids.pour, ids.walls]) await svc.assignWorker(pid, { taskId: id, workerId: worker.id });
  as(pm);
  // Stage 2: the project becomes active only with a Client-locked BOQ (cost baseline).
  await prisma.boqVersion.create({ data: { projectId: pid, versionNumber: 1, status: "LOCKED", total: 1, createdById: pm.id } });
  await svc.approvePlan(pid, { reason: "" });
});

test("TC-114 readiness explains blockers with the responsible record", async () => {
  const pour = await row(ids.pour);
  assert.equal(pour?.readiness.status, "BLOCKED");
  assert.equal(check(pour, "PREDECESSORS")?.evidence[0].id, ids.steel);
  assert.match(check(pour, "PREDECESSORS")?.detail ?? "", /Footing steel \(0% verified\)/);

  const steel = await row(ids.steel);
  // Planned start (day 0) is 3 days ago and nothing verified yet.
  assert.equal(steel?.readiness.status, "AT_RISK");
  assert.ok(steel?.readiness.warnings.some((w) => w.key === "START_PASSED"));
});

test("TC-115 a supervisor alone satisfies assignment (SRS option a); demo-module checks are not evaluated", async () => {
  const tank = await row(ids.tank);
  assert.equal(check(tank, "ASSIGNMENT")?.state, "OK");
  assert.equal(check(tank, "ASSIGNMENT")?.detail, "Assigned: Supervisor sup T, 0 workers.");
  assert.equal(check(tank, "MATERIALS")?.state, "NOT_EVALUATED");
  assert.equal(check(tank, "DRAWING")?.state, "NOT_EVALUATED");
  assert.equal(check(tank, "RFI")?.state, "NOT_EVALUATED");
});

test("TC-116 open site issue on a task makes it at risk with the issue as evidence", async () => {
  as(worker);
  const issue = await svc.reportSiteIssue({ taskId: ids.walls, type: "SHORTAGE", description: "Bricks not delivered yet", equipmentName: "", estimatedDelayDays: "" });
  const walls = await row(ids.walls);
  const warning = walls?.readiness.warnings.find((w) => w.key === "SITE_ISSUE");
  assert.equal(warning?.evidence[0].label, issue.code);
});

test("TC-117 readiness follows verification and hold-point inspection", async () => {
  await submitAndVerify(ids.steel, 100);
  let pour = await row(ids.pour);
  assert.equal(pour?.readiness.status, "BLOCKED");
  assert.match(check(pour, "PREDECESSORS")?.detail ?? "", /waiting for hold-point inspection/);

  as(sup);
  await svc.recordHoldPointInspection(pid, { taskId: ids.steel, result: "FAIL", notes: "", failureReason: "Cover blocks missing" });
  const steel = await row(ids.steel);
  assert.equal(check(steel, "INSPECTION")?.state, "BLOCKED");
  pour = await row(ids.pour);
  assert.match(check(pour, "PREDECESSORS")?.detail ?? "", /inspection failed/);

  as(sup);
  await svc.recordHoldPointInspection(pid, { taskId: ids.steel, result: "PASS", notes: "", failureReason: "" });
  pour = await row(ids.pour);
  assert.equal(check(pour, "PREDECESSORS")?.state, "OK");
  assert.equal(await row(ids.steel), undefined); // completed tasks leave the board
});

test("TC-118 access: worker cannot open the board but sees badges for own tasks only", async () => {
  as(worker);
  await assert.rejects(svc.getProjectReadiness(pid));
  const mine = await svc.getMyTaskReadiness();
  assert.deepEqual(Object.keys(mine).sort(), [ids.pour, ids.walls].sort());
  as(worker2);
  assert.deepEqual(await svc.getMyTaskReadiness(), {});
  as(pm);
  assert.equal(await svc.getTaskReadiness(pid, ids.steel), null);
  assert.equal((await svc.getTaskReadiness(pid, ids.pour))?.taskId, ids.pour);
});

test("TC-119 list badges carry status and the first reason for every unfinished task", async () => {
  as(pm);
  const badges = await svc.getTaskListReadiness(pid);
  assert.deepEqual(Object.keys(badges).sort(), [ids.pour, ids.walls, ids.tank].sort());
  assert.equal(badges[ids.walls].status, "BLOCKED");
  assert.match(badges[ids.walls].summary, /Foundation pour/);
  as(worker);
  const own = await svc.getMyTaskReadinessBadges();
  assert.equal(own[ids.tank], undefined);
});

const delayIds: Record<string, string> = {};

test("TC-120 worker reports a delay; readiness causes are offered and saved as suggested links", async () => {
  as(worker);
  const options = await svc.getDelayReportOptions();
  const walls = options.tasks.find((t) => t.id === ids.walls);
  assert.ok(walls);
  const keys = walls.suggestions.map((s) => s.key);
  assert.ok(keys.includes(`TASK:${ids.pour}`));
  const issue = walls.openIssues[0];
  assert.ok(issue);
  assert.ok(keys.includes(`SITE_ISSUE:${issue.id}`));
  assert.equal(walls.suggestions.find((s) => s.recordType === "SITE_ISSUE")?.causeType, "MATERIAL_SHORTAGE");

  const result = await svc.reportDelay({ taskId: ids.walls, causeType: "MATERIAL_SHORTAGE", description: "Bricks not delivered, masons idle", estimatedDays: "3", siteIssueId: issue.id, suggestionKeys: [`TASK:${ids.pour}`] });
  assert.equal(result.code, "DL-0001");
  assert.equal(result.linkCount, 2); // ticked predecessor + the related site issue
  delayIds.walls = result.id;

  const links = await prisma.delayCauseLink.findMany({ where: { delayId: result.id }, orderBy: { recordType: "asc" } });
  assert.deepEqual(links.map((l) => [l.recordType, l.status, l.suggested]), [["TASK", "SUGGESTED", true], ["SITE_ISSUE", "SUGGESTED", true]]);
  const taskLink = links.find((l) => l.recordType === "TASK");
  assert.deepEqual(taskLink?.evidenceSnapshot, { status: "NOT_STARTED", progressPercent: 0 });
  assert.equal(taskLink?.ownerLabel, "Task supervisor: sup T");
  assert.equal(await prisma.auditLog.count({ where: { action: "DELAY_REPORTED" } }), 1);
});

test("TC-121 forged or stale cause keys and foreign issues are refused", async () => {
  as(worker);
  await assert.rejects(svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Something else happened", estimatedDays: "2", siteIssueId: "", suggestionKeys: ["TASK:forged"] }), /no longer valid/);
  await assert.rejects(svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Something else happened", estimatedDays: "-1", siteIssueId: "", suggestionKeys: [] }), /0–90/);
  const other = await prisma.siteIssue.create({ data: { projectId: pid, code: "ISS-9999", taskId: ids.tank, type: "OTHER", description: "Other task issue", reportedById: sup.id } });
  await assert.rejects(svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Something else happened", estimatedDays: "2", siteIssueId: other.id, suggestionKeys: [] }), /open issue on the same task/);
});

test("TC-122 a worker reports only on assigned tasks; supervisor and PM may report on project tasks", async () => {
  as(worker2);
  assert.deepEqual((await svc.getDelayReportOptions()).tasks, []);
  await assert.rejects(svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Not my task at all", estimatedDays: "1", siteIssueId: "", suggestionKeys: [] }), /your own unfinished tasks/);
  as(pm);
  assert.ok((await svc.getDelayReportOptions(pid)).tasks.some((t) => t.id === ids.walls)); // SRS 6.9: "PM sab"
  as(sup);
  const tank = await svc.reportDelay({ taskId: ids.tank, causeType: "INSUFFICIENT_WORKFORCE", description: "No plumber available this week", estimatedDays: "2", siteIssueId: "", suggestionKeys: [] });
  assert.equal(tank.code, "DL-0002");
  delayIds.tank = tank.id;
});

test("TC-123 site lists: worker sees own delays, supervisor sees delays on supervised tasks", async () => {
  as(worker);
  assert.deepEqual((await svc.getMyDelayReports()).map((d) => d.code), ["DL-0001"]);
  as(sup);
  assert.deepEqual((await svc.getMyDelayReports()).map((d) => d.code).sort(), ["DL-0001", "DL-0002"]);
});

test("TC-124 only the project manager can review; supervisor and worker cannot", async () => {
  const link = await prisma.delayCauseLink.findFirstOrThrow({ where: { delayId: delayIds.walls, recordType: "TASK" } });
  for (const user of [sup, worker]) {
    as(user);
    await assert.rejects(svc.reviewDelayLink(pid, { linkId: link.id, decision: "CONFIRM", note: "" }));
    await assert.rejects(svc.decideDelay(pid, { delayId: delayIds.walls, decision: "DISMISS", note: "not allowed" }));
  }
  as(sup);
  const detail = await svc.getDelayDetail(pid, delayIds.walls);
  assert.equal(detail?.canManage, false);
  assert.equal(detail?.canLink, true); // SRS 6.9: supervisor reports and links in the project
  assert.ok((detail?.linkableRecords.length ?? 0) > 0);
  as(worker);
  await assert.rejects(svc.getDelayDetail(pid, delayIds.walls));
});

test("TC-125 PM confirms one cause, removes another with a note, links an extra record", async () => {
  as(pm);
  const links = await prisma.delayCauseLink.findMany({ where: { delayId: delayIds.walls } });
  const taskLink = links.find((l) => l.recordType === "TASK")!;
  const issueLink = links.find((l) => l.recordType === "SITE_ISSUE")!;
  await assert.rejects(svc.decideDelay(pid, { delayId: delayIds.walls, decision: "CONFIRM", note: "" }), /at least one cause/);
  await svc.reviewDelayLink(pid, { linkId: issueLink.id, decision: "CONFIRM", note: "" });
  await assert.rejects(svc.reviewDelayLink(pid, { linkId: taskLink.id, decision: "REMOVE", note: "" }), /why the link is removed/);
  await svc.reviewDelayLink(pid, { linkId: taskLink.id, decision: "REMOVE", note: "Pour finished on time" });

  const detail = await svc.getDelayDetail(pid, delayIds.walls);
  assert.ok(detail?.canManage);
  const steelKey = `TASK:${ids.steel}`;
  assert.ok(detail?.linkableRecords.some((r) => r.key === steelKey));
  assert.ok(!detail?.linkableRecords.some((r) => r.key === `TASK:${ids.walls}`)); // not the delayed task itself
  await svc.addDelayLink(pid, { delayId: delayIds.walls, recordKey: steelKey, causeType: "FAILED_INSPECTION" });
  await assert.rejects(svc.addDelayLink(pid, { delayId: delayIds.walls, recordKey: steelKey, causeType: "OTHER" }), /already linked/);
  const otherProject = await prisma.project.create({ data: { name: "Other", type: "RESIDENTIAL", location: "x", floors: 1, coveredArea: 1, startDate: new Date(), endDate: new Date(Date.now() + 864e5), createdById: admin.id } });
  const otherPhase = await prisma.projectPhase.create({ data: { projectId: otherProject.id, name: "P", sortOrder: 1 } });
  const foreign = await prisma.task.create({ data: { projectId: otherProject.id, phaseId: otherPhase.id, name: "Foreign", durationDays: 1, plannedEffort: 1 } });
  await assert.rejects(svc.addDelayLink(pid, { delayId: delayIds.walls, recordKey: `TASK:${foreign.id}`, causeType: "OTHER" }), /from this project/);

  const after = await svc.getDelayDetail(pid, delayIds.walls);
  assert.deepEqual(after?.links.map((l) => [l.recordType, l.status, l.suggested]).sort(), [["SITE_ISSUE", "CONFIRMED", true], ["TASK", "CONFIRMED", false], ["TASK", "REMOVED", true]].sort());
  assert.equal(after?.links.find((l) => l.status === "REMOVED")?.reviewNote, "Pour finished on time");
});

test("TC-126 evidence changes: the linked record's state now versus when it was linked", async () => {
  as(sup);
  const issue = await prisma.siteIssue.findFirstOrThrow({ where: { taskId: ids.walls } });
  await svc.resolveSiteIssue({ issueId: issue.id, resolutionNote: "Bricks delivered today" });
  as(pm);
  const detail = await svc.getDelayDetail(pid, delayIds.walls);
  const issueLink = detail?.links.find((l) => l.recordType === "SITE_ISSUE");
  assert.deepEqual(issueLink?.changes, [{ field: "status", before: "OPEN", after: "RESOLVED" }]);
  const steelLink = detail?.links.find((l) => l.recordType === "TASK" && l.status === "CONFIRMED");
  assert.deepEqual(steelLink?.changes, []);
  assert.equal(steelLink?.href, `/dashboard/projects/${pid}/tasks/${ids.steel}`);
});

test("TC-127 confirm, corrective action, keep one cause, resolve; closed delays are locked", async () => {
  as(pm);
  await svc.decideDelay(pid, { delayId: delayIds.walls, decision: "CONFIRM", note: "" });
  await assert.rejects(svc.decideDelay(pid, { delayId: delayIds.walls, decision: "DISMISS", note: "change mind" }), /already been decided/);
  await svc.saveCorrectiveAction(pid, { delayId: delayIds.walls, correctiveAction: "Order bricks from a second supplier", actionOwner: "Procurement: Ali", actionDueDate: "2027-01-10" });
  const confirmed = (await prisma.delayCauseLink.findMany({ where: { delayId: delayIds.walls, status: "CONFIRMED" } }));
  await svc.reviewDelayLink(pid, { linkId: confirmed[0].id, decision: "REMOVE", note: "Not the real cause" });
  await assert.rejects(svc.reviewDelayLink(pid, { linkId: confirmed[1].id, decision: "REMOVE", note: "Not the real cause" }), /at least one confirmed cause/);
  await assert.rejects(svc.resolveDelay(pid, { delayId: delayIds.walls, note: "" }), /how the delay was resolved/);
  await svc.resolveDelay(pid, { delayId: delayIds.walls, note: "Bricks arrived, masons back" });
  await assert.rejects(svc.saveCorrectiveAction(pid, { delayId: delayIds.walls, correctiveAction: "Too late now", actionOwner: "", actionDueDate: "" }), /closed/);
  const delay = await prisma.delayReport.findUniqueOrThrow({ where: { id: delayIds.walls } });
  assert.equal(delay.status, "RESOLVED");
  assert.equal(delay.actionOwner, "Procurement: Ali");
  const actions = (await prisma.auditLog.findMany({ where: { entityId: delayIds.walls }, select: { action: true } })).map((a) => a.action);
  for (const action of ["DELAY_REPORTED", "DELAY_LINK_CONFIRMED", "DELAY_LINK_REMOVED", "DELAY_LINK_ADDED", "DELAY_CONFIRMED", "DELAY_ACTION_SAVED", "DELAY_RESOLVED"]) {
    assert.ok(actions.includes(action), action);
  }
});

test("TC-128 dismiss needs a note; the register lists every delay with its state", async () => {
  as(pm);
  await assert.rejects(svc.decideDelay(pid, { delayId: delayIds.tank, decision: "DISMISS", note: "" }), /why the delay is dismissed/);
  await svc.decideDelay(pid, { delayId: delayIds.tank, decision: "DISMISS", note: "Plumber came the next day" });
  const list = await svc.getProjectDelays(pid);
  assert.deepEqual(list.map((d) => [d.code, d.status]).sort(), [["DL-0001", "RESOLVED"], ["DL-0002", "DISMISSED"]]);
  as(sup);
  assert.equal((await svc.getProjectDelays(pid)).length, 2);
});

test("TC-129 schedule impact: float absorbs the delay first, the rest moves successors and the project", async () => {
  // Plan now: steel 2 -> pour 1 -> walls 4 (critical chain, 7 days); tank 3 has 4 days of float.
  as(sup);
  const tankDelay = await svc.reportDelay({ taskId: ids.tank, causeType: "WEATHER", description: "Heavy rain, digging stopped", estimatedDays: "3", siteIssueId: "", suggestionKeys: [] });
  const tankImpact = await svc.getDelayImpact(pid, tankDelay.id);
  assert.equal(tankImpact?.taskFloat, 4);
  assert.equal(tankImpact?.absorbedByFloat, 3);
  assert.equal(tankImpact?.projectImpactDays, 0);
  assert.equal(tankImpact?.confirmed, null);

  as(worker);
  const pourDelay = await svc.reportDelay({ taskId: ids.pour, causeType: "EQUIPMENT_BREAKDOWN", description: "Concrete mixer broke down", estimatedDays: "2", siteIssueId: "", suggestionKeys: [] });
  await assert.rejects(svc.getDelayImpact(pid, pourDelay.id)); // workers cannot open project delays
  as(pm);
  const pourImpact = await svc.getDelayImpact(pid, pourDelay.id);
  assert.equal(pourImpact?.taskWasCritical, true);
  assert.equal(pourImpact?.projectImpactDays, 2);
  assert.deepEqual(pourImpact?.affected.map((t) => [t.name, t.startShiftDays]), [["Plinth walls", 2]]);
  delayIds.pour = pourDelay.id;
  delayIds.weather = tankDelay.id;
});

test("TC-130 confirming stores the impact; the progress summary shows confirmed delays without links", async () => {
  as(pm);
  await svc.addDelayLink(pid, { delayId: delayIds.pour, recordKey: `ASSIGNMENT:${ids.pour}`, causeType: "EQUIPMENT_BREAKDOWN" });
  await svc.decideDelay(pid, { delayId: delayIds.pour, decision: "CONFIRM", note: "" });
  const stored = await prisma.delayReport.findUniqueOrThrow({ where: { id: delayIds.pour } });
  assert.deepEqual([stored.confirmedTaskFloat, stored.confirmedImpactDays, stored.confirmedAffectedCount], [0, 2, 1]);
  const impact = await svc.getDelayImpact(pid, delayIds.pour);
  assert.deepEqual(impact?.confirmed, { taskFloat: 0, impactDays: 2, affectedCount: 1 });

  const summary = await svc.getConfirmedDelaySummary(pid);
  assert.deepEqual(summary.map((d) => [d.code, d.status, d.projectImpactDays]).sort(), [["DL-0001", "RESOLVED", 3], ["DL-0004", "CONFIRMED", 2]].sort());
  // Walls is the last critical task, so its 3-day delay (DL-0001) moved the finish by 3 days.
  assert.ok(summary.every((d) => !("links" in d)));
  assert.equal(summary.find((d) => d.code === "DL-0004")?.causeLabel, "Equipment breakdown");
});

test("TC-131 impact follows plan changes; confirmed figures stay as recorded", async () => {
  as(pm);
  // pour is not a hold-point task, so the PM may remove the pour -> walls link.
  const dep = await prisma.taskDependency.findFirstOrThrow({ where: { successorId: ids.walls } });
  await svc.removeDependency(pid, dep.id);
  const impact = await svc.getDelayImpact(pid, delayIds.pour);
  assert.equal(impact?.affected.length, 0);
  assert.ok((impact?.projectImpactDays ?? 0) < 2);
  assert.deepEqual(impact?.confirmed, { taskFloat: 0, impactDays: 2, affectedCount: 1 });
});

test("TC-135 partial readiness: READY on live checks is labelled with the unevaluated count everywhere", async () => {
  // Move the project start to today so no planned start has passed yet.
  const now = new Date();
  await prisma.project.update({ where: { id: pid }, data: { startDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) } });

  as(pm);
  const board = await svc.getProjectReadiness(pid);
  const pour = board.rows.find((r) => r.taskId === ids.pour);
  // Predecessor (steel) completed, supervisor and worker assigned, no open issue.
  assert.equal(pour?.readiness.status, "READY");
  assert.equal(pour?.readiness.fullyReady, false);
  assert.equal(pour?.readiness.notEvaluatedCount, 2);
  assert.equal(pour?.readiness.label, "Live checks passed · 2 not evaluated");
  assert.equal(check(pour, "DRAWING")?.state, "NOT_APPLICABLE");

  const walls = board.rows.find((r) => r.taskId === ids.walls);
  // Its dependency was removed in TC-131: no predecessors is not applicable, not missing.
  assert.equal(check(walls, "PREDECESSORS")?.state, "NOT_APPLICABLE");
  assert.equal(walls?.readiness.notEvaluatedCount, 2);

  const tank = board.rows.find((r) => r.taskId === ids.tank);
  // Referenced drawing P-01 is counted; the open issue ISS-9999 (TC-121) keeps it at risk.
  assert.equal(tank?.readiness.label, "At risk · 3 not evaluated");

  assert.equal(board.counts.fullyReady, 0);
  assert.equal(board.counts.liveChecksPassed, 2);
  assert.equal(board.counts.notEvaluatedChecks, 2 + 2 + 3);

  const badges = await svc.getTaskListReadiness(pid);
  assert.deepEqual([badges[ids.pour].label, badges[ids.pour].notEvaluatedCount], ["Live checks passed · 2 not evaluated", 2]);
  as(worker);
  assert.equal((await svc.getMyTaskReadinessBadges())[ids.pour].label, "Live checks passed · 2 not evaluated");
  as(pm);
  assert.equal((await svc.getTaskReadiness(pid, ids.pour))?.readiness.label, "Live checks passed · 2 not evaluated");
});

test("TC-136 unavailable data never becomes a delay cause", async () => {
  as(worker);
  const pour = (await svc.getDelayReportOptions()).tasks.find((t) => t.id === ids.pour);
  // Materials and RFI are not evaluated: nothing is suggested from them.
  assert.deepEqual(pour?.suggestions, []);
});

test("TC-137 completed predecessor without actual dates (completed before G3) does not disturb readiness", async () => {
  as(pm);
  const phase = await prisma.projectPhase.findFirstOrThrow({ where: { projectId: pid } });
  const f = (name: string, days: string) => ({ phaseId: phase.id, name, floor: "", zone: "", priority: "MEDIUM", durationDays: days, plannedEffort: days, plannedQuantity: "", unit: "", requiresHoldPoint: "", drawingReference: "" });
  const legacy = await svc.createTask(pid, f("Site clearing (old)", "2"));
  const next = await svc.createTask(pid, f("Setting out", "1"));
  await svc.addDependency(pid, { taskId: next.id, predecessorId: legacy.id });
  await svc.setTaskSupervisor(pid, { taskId: next.id, supervisorId: sup.id });
  // Simulate data from before the actual-date columns: completed, no dates.
  await prisma.task.update({ where: { id: legacy.id }, data: { status: "COMPLETED", progressPercent: 100, actualStart: null, actualFinish: null } });

  const setting = (await svc.getProjectReadiness(pid)).rows.find((r) => r.taskId === next.id);
  assert.equal(check(setting, "PREDECESSORS")?.state, "OK");
  assert.equal(setting?.readiness.warnings.length, 0);
  assert.equal(setting?.readiness.label, "Live checks passed · 2 not evaluated");
  ids.setting = next.id;
});

test("TC-138 critical task whose predecessor is behind its planned progress is at risk", async () => {
  as(pm);
  const phase = await prisma.projectPhase.findFirstOrThrow({ where: { projectId: pid } });
  const f = (name: string, days: string) => ({ phaseId: phase.id, name, floor: "", zone: "", priority: "MEDIUM", durationDays: days, plannedEffort: days, plannedQuantity: "", unit: "", requiresHoldPoint: "", drawingReference: "" });
  const long = await svc.createTask(pid, f("Boundary wall", "10"));
  const gate = await svc.createTask(pid, f("Main gate", "1"));
  await svc.addDependency(pid, { taskId: gate.id, predecessorId: long.id });
  for (const id of [long.id, gate.id]) await svc.setTaskSupervisor(pid, { taskId: id, supervisorId: sup.id });
  // Boundary wall started today (offset 0), 0% verified, 10% planned by end of today.
  await prisma.task.update({ where: { id: long.id }, data: { status: "IN_PROGRESS" } });

  const gateRow = (await svc.getProjectReadiness(pid)).rows.find((r) => r.taskId === gate.id);
  assert.equal(gateRow?.isCritical, true);
  assert.equal(gateRow?.readiness.status, "BLOCKED"); // predecessor not complete (condition 1)
  const behind = gateRow?.readiness.warnings.find((w) => w.key === "PREDECESSOR_BEHIND");
  assert.match(behind?.detail ?? "", /Boundary wall is behind its planned progress \(0% verified, 10% planned by today\)/);
  assert.equal(behind?.evidence[0].id, long.id);
});

test("TC-139 SRS 6.9 permissions: PM reports, supervisor reports on any project task and suggests links", async () => {
  const phase = await prisma.projectPhase.findFirstOrThrow({ where: { projectId: pid } });
  // A task with no supervisor and no workers: not supervised by sup.
  const fence = await prisma.task.create({ data: { projectId: pid, phaseId: phase.id, name: "Fence posts", durationDays: 2, plannedEffort: 2 } });

  as(sup);
  const supDelay = await svc.reportDelay({ taskId: fence.id, causeType: "WEATHER", description: "Rain stopped fence digging", estimatedDays: "0", siteIssueId: "", suggestionKeys: [] });
  assert.ok(supDelay.code.startsWith("DL-"));
  assert.equal((await prisma.delayReport.findUniqueOrThrow({ where: { id: supDelay.id } })).estimatedDays, 0); // SRS: estimated days ≥ 0

  as(pm);
  const pmDelay = await svc.reportDelay({ taskId: ids.tank, causeType: "LATE_APPROVAL", description: "Tank drawing approval is pending", estimatedDays: "1", siteIssueId: "", suggestionKeys: [] });
  assert.equal((await prisma.delayReport.findUniqueOrThrow({ where: { id: pmDelay.id } })).reportedById, pm.id);

  // Supervisor suggests a record; it waits for the PM.
  as(sup);
  await svc.addDelayLink(pid, { delayId: pmDelay.id, recordKey: `ASSIGNMENT:${ids.tank}`, causeType: "INSUFFICIENT_WORKFORCE" });
  const suggested = await prisma.delayCauseLink.findFirstOrThrow({ where: { delayId: pmDelay.id, recordType: "ASSIGNMENT" } });
  assert.equal(suggested.status, "SUGGESTED");
  assert.equal(suggested.suggested, false);
  assert.equal(suggested.addedById, sup.id);
  assert.equal(suggested.reviewedById, null);
  await assert.rejects(svc.reviewDelayLink(pid, { linkId: suggested.id, decision: "CONFIRM", note: "" }));

  as(worker);
  await assert.rejects(svc.addDelayLink(pid, { delayId: pmDelay.id, recordKey: `TASK:${ids.steel}`, causeType: "OTHER" }));

  as(pm);
  await svc.reviewDelayLink(pid, { linkId: suggested.id, decision: "CONFIRM", note: "" });
  assert.equal((await prisma.delayCauseLink.findUniqueOrThrow({ where: { id: suggested.id } })).status, "CONFIRMED");
});

test("TC-140 readiness → delay: blocked tasks past planned start are suggested to the PM until a delay is open", async () => {
  as(pm);
  const gate = await prisma.task.findFirstOrThrow({ where: { projectId: pid, name: "Main gate" } });
  const yesterday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 1));
  await prisma.task.update({ where: { id: gate.id }, data: { plannedStart: yesterday } });

  const before = await svc.getDelayReportSuggestions(pid);
  const item = before.find((s) => s.taskId === gate.id);
  assert.ok(item, "blocked task past its planned start is suggested");
  assert.match(item!.summary, /Boundary wall/);
  // Tasks with an open delay are not suggested again.
  const open = await prisma.delayReport.findMany({ where: { projectId: pid, status: { in: ["REPORTED", "CONFIRMED"] } }, select: { taskId: true } });
  for (const delay of open) assert.ok(!before.some((s) => s.taskId === delay.taskId));

  // The report form offers the readiness cause for that task (pre-filled on the page).
  const option = (await svc.getDelayReportOptions(pid)).tasks.find((t) => t.id === gate.id);
  const suggestion = option?.suggestions.find((s) => s.key.startsWith("TASK:"));
  assert.equal(suggestion?.causeType, "INCOMPLETE_PREDECESSOR");
  await svc.reportDelay({ taskId: gate.id, causeType: suggestion!.causeType, description: "Gate waits for the boundary wall", estimatedDays: "2", siteIssueId: "", suggestionKeys: option!.suggestions.map((s) => s.key) });
  assert.ok(!(await svc.getDelayReportSuggestions(pid)).some((s) => s.taskId === gate.id));

  as(sup);
  await assert.rejects(svc.getDelayReportSuggestions(pid)); // Project Manager only
});

test("TC-141 delay summary data: list items carry the impact recorded at confirmation", async () => {
  as(pm);
  const delays = await svc.getProjectDelays(pid);
  const confirmed = delays.filter((d) => d.status === "CONFIRMED" || d.status === "RESOLVED");
  assert.ok(confirmed.length > 0);
  for (const delay of confirmed) assert.equal(typeof delay.confirmedImpactDays, "number");
  for (const delay of delays.filter((d) => d.status === "REPORTED")) assert.equal(delay.confirmedImpactDays, null);
});

test("TC-142 optional photos on a delay report: stored, shown on the detail, invalid files refused", async () => {
  as(worker);
  const walls = (await svc.getDelayReportOptions()).tasks.find((t) => t.id === ids.walls);
  assert.ok(walls);
  const bad = [new File([new Uint8Array([1, 2, 3])], "notes.txt", { type: "text/plain" })];
  const before = await prisma.delayReport.count();
  await assert.rejects(svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Scaffold blew down overnight", estimatedDays: "1", siteIssueId: "", suggestionKeys: [] }, bad), /JPG, PNG or WEBP/);
  assert.equal(await prisma.delayReport.count(), before);

  // An empty file input (no file chosen) is ignored.
  const empty = new File([], "", { type: "application/octet-stream" });
  const result = await svc.reportDelay({ taskId: ids.walls, causeType: "OTHER", description: "Scaffold blew down overnight", estimatedDays: "1", siteIssueId: "", suggestionKeys: [] }, [...photo(), empty]);
  const photos = await prisma.delayPhoto.findMany({ where: { delayId: result.id } });
  assert.equal(photos.length, 1);
  assert.equal(photos[0].uploadedById, worker.id);
  assert.ok(photos[0].storageKey.startsWith(`delays/${worker.id}/`));

  as(pm);
  const detail = await svc.getDelayDetail(pid, result.id);
  assert.deepEqual(detail?.photos.map((p) => p.id), [photos[0].id]);
});

test.after(async () => { await prisma.$disconnect(); });
