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

const ids = { steel: "", pour: "", tank: "", walls: "" };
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

test("TC-115 missing workers is a risk; demo-module checks are not evaluated", async () => {
  const tank = await row(ids.tank);
  assert.equal(check(tank, "ASSIGNMENT")?.state, "RISK");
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

test.after(async () => { await prisma.$disconnect(); });
