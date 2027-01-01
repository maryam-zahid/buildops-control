import test from "node:test";
import assert from "node:assert/strict";

// End-to-end G5 / G6 flow through the real services and PostgreSQL.
// Run with: npm run test:integration (needs a *_test database with migrations applied).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/verification.service")),
  ...(await import("@/services/progress-reports.service")),
  ...(await import("@/services/inspections.service")),
  ...(await import("@/services/tasks.service")),
  ...(await import("@/services/schedule.service")),
  ...(await import("@/services/projects.service")),
  ...(await import("@/services/site-issues.service")),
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
const sup2 = await mk("SITE_SUPERVISOR", "sup2");
const worker = await mk("WORKER", "worker");

const today = new Date(); const ymd = today.toISOString().slice(0, 10);
const project = await prisma.project.create({ data: { name: "Ali Residency", type: "RESIDENTIAL", location: "Isb", floors: 2, coveredArea: 3000, startDate: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 3)), endDate: new Date(Date.UTC(today.getUTCFullYear() + 1, 0, 1)), createdById: admin.id } });
for (const u of [pm, sup, sup2, worker]) await prisma.projectMember.create({ data: { projectId: project.id, userId: u.id, addedById: admin.id } });

let steelId = ""; let pourId = ""; let plainId = "";
const pid = project.id;

test("PM plans: phase, hold-point task, plain task, successor; approve plan", async () => {
  as(pm);
  const phase = await svc.createPhase(pid, { name: "Foundation" });
  const f = (name: string, hold: boolean) => ({ phaseId: phase.id, name, floor: "", zone: "", priority: "MEDIUM", durationDays: "2", plannedEffort: "2", plannedQuantity: "100", unit: "kg", requiresHoldPoint: hold ? "on" : "", drawingReference: "" });
  steelId = (await svc.createTask(pid, f("Footing steel", true))).id;
  plainId = (await svc.createTask(pid, f("Site clearing", false))).id;
  pourId = (await svc.createTask(pid, f("Foundation pour", false))).id;
  await svc.addDependency(pid, { taskId: pourId, predecessorId: steelId });
  for (const id of [steelId, plainId, pourId]) await svc.setTaskSupervisor(pid, { taskId: id, supervisorId: sup.id });
  as(sup);
  for (const id of [steelId, plainId, pourId]) await svc.assignWorker(pid, { taskId: id, workerId: worker.id });
  as(pm);
  // Stage 2: the project becomes active only with a Client-locked BOQ (cost baseline).
  await prisma.boqVersion.create({ data: { projectId: pid, versionNumber: 1, status: "LOCKED", total: 1, createdById: pm.id } });
  const r = await svc.approvePlan(pid, { reason: "" });
  assert.equal(r.status, "ACTIVE");
});

const photo = () => [new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1])], "p.jpg", { type: "image/jpeg" })];
async function submitAndVerify(taskId: string, qty: number, decision = "VERIFY", corrected?: number) {
  as(worker);
  const rep = await svc.submitProgress({ taskId, workDate: ymd, quantity: String(qty), note: "", delayReason: "" }, photo());
  as(sup);
  await svc.reviewProgressReport({ reportId: rep.id, decision, verifiedQuantity: corrected === undefined ? "" : String(corrected), feedback: decision === "VERIFY" ? "" : "Two bars not tied" });
  return prisma.task.findUniqueOrThrow({ where: { id: taskId } });
}

test("1. task without hold point completes at 100% as before", async () => {
  const t = await submitAndVerify(plainId, 100);
  assert.equal(t.status, "COMPLETED");
  assert.ok(t.actualFinish);
});

test("dependent work is blocked before the hold-point task passes", async () => {
  as(worker);
  await assert.rejects(svc.submitProgress({ taskId: pourId, workDate: ymd, quantity: "10", note: "", delayReason: "" }, photo()), /blocked until the hold-point inspection passes for: Footing steel/);
});

test("2. hold-point task moves to AWAITING_INSPECTION at 100% (with correction)", async () => {
  let t = await submitAndVerify(steelId, 50, "CORRECT", 40);
  assert.equal(t.status, "IN_PROGRESS");
  assert.equal(t.verifiedQuantity, 40);
  const corrected = await prisma.progressReport.findFirstOrThrow({ where: { taskId: steelId } });
  assert.equal(corrected.status, "CORRECTED");
  t = await submitAndVerify(steelId, 60);
  assert.equal(t.verifiedQuantity, 100);
  assert.equal(t.progressPercent, 100);
  assert.equal(t.status, "AWAITING_INSPECTION");
  assert.equal(t.actualFinish, null);
});

test("6. no extra quantity while awaiting inspection", async () => {
  as(worker);
  await assert.rejects(svc.submitProgress({ taskId: steelId, workDate: ymd, quantity: "1", note: "", delayReason: "" }, photo()), /waiting for its hold-point inspection/);
});

test("3. only the task's site supervisor can record the inspection", async () => {
  as(sup2);
  await assert.rejects(svc.recordHoldPointInspection(pid, { taskId: steelId, result: "PASS", notes: "", failureReason: "" }), /Only the task's site supervisor/);
  as(pm);
  await assert.rejects(svc.recordHoldPointInspection(pid, { taskId: steelId, result: "PASS", notes: "", failureReason: "" }));
  as(worker);
  await assert.rejects(svc.recordHoldPointInspection(pid, { taskId: steelId, result: "PASS", notes: "", failureReason: "" }));
});

test("5. FAIL needs a reason and returns the task to IN_PROGRESS without touching quantities", async () => {
  as(sup);
  await assert.rejects(svc.recordHoldPointInspection(pid, { taskId: steelId, result: "FAIL", notes: "", failureReason: "" }), /rejection reason/);
  await svc.recordHoldPointInspection(pid, { taskId: steelId, result: "FAIL", notes: "", failureReason: "Cover blocks missing at grid B2" });
  const t = await prisma.task.findUniqueOrThrow({ where: { id: steelId } });
  assert.equal(t.status, "IN_PROGRESS");
  assert.equal(t.verifiedQuantity, 100);
  assert.equal(t.progressPercent, 100);
});

test("6/7. after FAIL: no new quantity, successor still blocked, PM cannot override", async () => {
  as(worker);
  await assert.rejects(svc.submitProgress({ taskId: steelId, workDate: ymd, quantity: "5", note: "", delayReason: "" }, photo()), /re-inspection/);
  await assert.rejects(svc.submitProgress({ taskId: pourId, workDate: ymd, quantity: "5", note: "", delayReason: "" }, photo()), /blocked/);
  as(pm);
  const dep = await prisma.taskDependency.findFirstOrThrow({ where: { successorId: pourId } });
  await assert.rejects(svc.removeDependency(pid, dep.id), /cannot be removed/);
  const steel = await prisma.task.findUniqueOrThrow({ where: { id: steelId } });
  const form = { phaseId: steel.phaseId, name: steel.name, floor: "", zone: "", priority: "MEDIUM", durationDays: "2", plannedEffort: "2", plannedQuantity: "100", unit: "kg", requiresHoldPoint: "", drawingReference: "" };
  await assert.rejects(svc.updateTask(pid, steelId, form), /inspection records/);
  await assert.rejects(svc.updateProject(pid, { name: "Ali Residency", type: "RESIDENTIAL", location: "Isb", floors: "2", coveredArea: "3000", units: "", startDate: project.startDate.toISOString().slice(0, 10), endDate: project.endDate.toISOString().slice(0, 10), status: "COMPLETED", clientId: "" }), /not completed/);
});

test("4/8. re-inspection PASS completes the task, records actual finish and keeps history", async () => {
  as(sup);
  const r = await svc.recordHoldPointInspection(pid, { taskId: steelId, result: "PASS", notes: "Cover blocks fixed", failureReason: "ignored on pass" });
  assert.equal(r.attempt, 2);
  const t = await prisma.task.findUniqueOrThrow({ where: { id: steelId } });
  assert.equal(t.status, "COMPLETED");
  assert.ok(t.actualFinish);
  assert.equal(t.verifiedQuantity, 100);
  const history = await prisma.inspection.findMany({ where: { taskId: steelId }, orderBy: { attempt: "asc" } });
  assert.deepEqual(history.map((h) => [h.code, h.attempt, h.result]), [["INS-0001", 1, "FAIL"], ["INS-0002", 2, "PASS"]]);
  assert.equal(history[0].failureReason, "Cover blocks missing at grid B2");
  assert.equal(history[1].failureReason, null);
  assert.equal(history[1].inspectorId, sup.id);
  const audits = await prisma.auditLog.findMany({ where: { action: { in: ["INSPECTION_FAILED", "INSPECTION_PASSED"] } } });
  assert.equal(audits.length, 2);
  await assert.rejects(svc.recordHoldPointInspection(pid, { taskId: steelId, result: "PASS", notes: "", failureReason: "" }), /already passed/);
});

test("7. successor is unblocked after PASS", async () => {
  const t = await submitAndVerify(pourId, 30);
  assert.equal(t.status, "IN_PROGRESS");
});

test("panel data for supervisor vs PM", async () => {
  as(sup);
  const p1 = await svc.getHoldPointPanel(pid, steelId);
  assert.equal(p1?.history.length, 2);
  assert.equal(p1?.canRecord, false);
  as(pm);
  const p2 = await svc.getHoldPointPanel(pid, steelId);
  assert.equal(p2?.canRecord, false);
  assert.equal(await svc.getHoldPointPanel(pid, plainId), null);
});

test("G6 site issue report + resolve via services", async () => {
  as(worker);
  const issue = await svc.reportSiteIssue({ taskId: pourId, type: "EQUIPMENT_BREAKDOWN", description: "Mixer stopped working", equipmentName: "Mixer M-02", estimatedDelayDays: "" });
  assert.equal(issue.code, "ISS-0001");
  as(pm);
  await svc.resolveSiteIssue({ issueId: issue.id, resolutionNote: "Mixer repaired" });
  await assert.rejects(svc.resolveSiteIssue({ issueId: issue.id, resolutionNote: "again" }), /already resolved/);
});

test.after(async () => { await prisma.$disconnect(); });
