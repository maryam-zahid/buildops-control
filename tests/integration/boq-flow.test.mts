import test from "node:test";
import assert from "node:assert/strict";

// Stage 2: rate log, BOQ, Client Approve & Lock, budget changes and the
// project activation gate, through the real services and PostgreSQL.
// Run with: npm run test:integration (needs a *_test database).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/materials.service")),
  ...(await import("@/services/rates.service")),
  ...(await import("@/services/boq.service")),
  ...(await import("@/services/tasks.service")),
  ...(await import("@/services/schedule.service")),
  ...(await import("@/services/budget-changes.service")),
};
type TestUser = { id: string; role: string };
const as = (user: TestUser) => {
  (globalThis as typeof globalThis & { __testUser?: TestUser }).__testUser = user;
};

await prisma.$executeRawUnsafe("TRUNCATE users, projects, audit_logs CASCADE");
const mk = (role: string, n: string) => prisma.user.create({ data: { clerkId: n, firstName: n, lastName: "T", email: `${n}@t.pk`, role: role as "WORKER" } });
const admin = await mk("SYSTEM_ADMIN", "admin");
const officer = await mk("PROCUREMENT_OFFICER", "officer");
const pm = await mk("PROJECT_MANAGER", "pm");
const sup = await mk("SITE_SUPERVISOR", "sup");
const client = await mk("CLIENT", "client");
const client2 = await mk("CLIENT", "client2");

const ids: Record<string, string> = {};

const mkProject = async (name: string, members: { id: string }[], clientId: string | null) => {
  const project = await prisma.project.create({ data: { name, type: "RESIDENTIAL", location: "Isb", floors: 2, coveredArea: 2000, clientId, startDate: new Date("2027-01-04T00:00:00Z"), endDate: new Date("2027-12-31T00:00:00Z"), createdById: admin.id } });
  for (const u of members) await prisma.projectMember.create({ data: { projectId: project.id, userId: u.id, addedById: admin.id } });
  return project.id;
};
const pid = await mkProject("Ali Residency", [pm, sup, client, officer], client.id);

const item = (over: Record<string, string> = {}) => ({
  code: "FD-01", phase: "Foundation", description: "PCC 1:4:8 under footings", unit: "cft", isLumpSum: "",
  quantity: "100", labourRate: "120", otherRate: "30", lumpSumMaterial: "", lumpSumLabour: "", lumpSumOther: "", taskId: "",
  rateLines: JSON.stringify([{ materialId: ids.cement, consumptionPerUnit: 0.1, wastagePercent: 2, rate: 1650 }]),
  ...over,
});

test("TC-159 rate log: latest rate, >10% change needs a note", async () => {
  as(officer);
  ids.cement = (await svc.createMaterial({ name: "OPC Cement", unit: "bag", category: "Cement" })).id;
  ids.sand = (await svc.createMaterial({ name: "Sand", unit: "cft", category: "Aggregate" })).id;

  await svc.recordMaterialRate({ materialId: ids.cement, rate: "1400", effectiveDate: "2027-01-01", supplierId: "", note: "" });
  await assert.rejects(
    svc.recordMaterialRate({ materialId: ids.cement, rate: "1600", effectiveDate: "2027-01-05", supplierId: "", note: "" }),
    /more than 10%/
  );
  await svc.recordMaterialRate({ materialId: ids.cement, rate: "1600", effectiveDate: "2027-01-05", supplierId: "", note: "Budget increase on cement" });
  await svc.recordMaterialRate({ materialId: ids.cement, rate: "1650", effectiveDate: "2027-01-06", supplierId: "", note: "" });
  await svc.recordMaterialRate({ materialId: ids.sand, rate: "90", effectiveDate: "2027-01-01", supplierId: "", note: "" });

  const latest = await svc.getLatestMaterialRates();
  assert.equal(latest.find((m) => m.id === ids.cement)?.latestRate, 1650);

  as(pm);
  const log = await svc.getRateLog();
  assert.equal(log.entries[0].rate, 1650);
  assert.equal(log.entries.find((e) => e.rate === 1600)?.changePercent, 14.3);
  await assert.rejects(svc.recordMaterialRate({ materialId: ids.sand, rate: "95", effectiveDate: "2027-01-02", supplierId: "", note: "" }), /Forbidden/);
});

test("TC-160 PM prepares the draft BOQ with rate analysis; costs follow lib/boq", async () => {
  as(pm);
  const phase = await svc.createPhase(pid, { name: "Foundation" });
  ids.task = (await svc.createTask(pid, { phaseId: phase.id, name: "Footing PCC", floor: "", zone: "", priority: "MEDIUM", durationDays: "2", plannedEffort: "2", plannedQuantity: "100", unit: "cft", requiresHoldPoint: "", drawingReference: "" })).id;

  await svc.saveBoqItem(pid, null, item({ taskId: ids.task }));
  await assert.rejects(svc.saveBoqItem(pid, null, item()), /already used/);
  await assert.rejects(svc.saveBoqItem(pid, null, item({ code: "X1" })), /code like FD-01/);
  await svc.saveBoqItem(pid, null, item({ code: "EX-01", phase: "Excavation & Earthwork", description: "Excavation", rateLines: "[]", labourRate: "40", otherRate: "10", quantity: "1000" }));
  await svc.saveBoqItem(pid, null, item({ code: "EW-01", phase: "External Works", description: "Boundary gate", isLumpSum: "on", lumpSumMaterial: "50000", lumpSumLabour: "20000", lumpSumOther: "", rateLines: "[]", unit: "nos" }));

  const boq = await svc.getProjectBoq(pid);
  assert.equal(boq?.current?.status, "DRAFT");
  assert.equal(boq?.current?.versionNumber, 1);
  const fd = boq?.current?.items.find((i) => i.code === "FD-01");
  // 0.1 × 1.02 × 1650 = 168.30 per cft → 16,830 material + 12,000 labour + 3,000 other
  assert.equal(fd?.materialCost, 16830);
  assert.equal(fd?.total, 31830);
  assert.equal(fd?.taskName, "Footing PCC");
  const ew = boq?.current?.items.find((i) => i.code === "EW-01");
  assert.equal(ew?.unit, "LS");
  assert.equal(ew?.total, 70000);
  assert.equal(boq?.current?.total, 31830 + 50000 + 70000);
  assert.equal(boq?.canEdit, true);
  assert.equal(boq?.costLocked, false);
});

test("TC-161 only the PM edits; the client does not see a draft", async () => {
  as(sup);
  await assert.rejects(svc.saveBoqItem(pid, null, item({ code: "FD-02" })), /Forbidden/);
  assert.equal((await svc.getProjectBoq(pid))?.canEdit, false);

  as(client);
  const seen = await svc.getProjectBoq(pid);
  assert.equal(seen?.current, null);
  assert.equal(seen?.versions.length, 0);

  as(pm);
  const ex = (await svc.getProjectBoq(pid))?.current?.items.find((i) => i.code === "EX-01");
  await svc.deleteBoqItem(pid, ex!.id);
  await svc.saveBoqItem(pid, null, item({ code: "EX-01", phase: "Excavation & Earthwork", description: "Excavation", rateLines: "[]", labourRate: "40", otherRate: "10", quantity: "1000" }));
  assert.equal((await svc.getProjectBoq(pid))?.current?.items.length, 3);
});

test("TC-162 plan approval alone keeps the project in planning", async () => {
  as(pm);
  await svc.setTaskSupervisor(pid, { taskId: ids.task, supervisorId: sup.id });
  const plan = await svc.approvePlan(pid, { reason: "" });
  assert.equal(plan.status, "PLANNING");
  const status = await svc.getBaselineStatus(pid);
  assert.deepEqual([status.scheduleApproved, status.costLocked, status.legacyWithoutCostBaseline], [true, false, false]);
});

test("TC-163 PM submits; the Client asks for changes, then approves and locks: project activates", async () => {
  as(client);
  await assert.rejects(svc.decideBoq(pid, { decision: "APPROVE", note: "" }), /no BOQ waiting/);

  as(pm);
  await svc.saveBoqItem(pid, null, item({ code: "FD-09", description: "Missing rate item", rateLines: "[]", labourRate: "", otherRate: "" }));
  await assert.rejects(svc.submitBoq(pid), /no rate yet: FD-09/);
  const fd9 = (await svc.getProjectBoq(pid))?.current?.items.find((i) => i.code === "FD-09");
  await svc.deleteBoqItem(pid, fd9!.id);
  const submitted = await svc.submitBoq(pid);
  assert.equal(submitted.total, 151830);
  await assert.rejects(svc.saveBoqItem(pid, null, item({ code: "FD-03" })), /waiting for the Client/);

  as(client);
  const seen = await svc.getProjectBoq(pid);
  assert.equal(seen?.current?.status, "SUBMITTED");
  assert.equal(seen?.canDecide, true);
  await assert.rejects(svc.decideBoq(pid, { decision: "REQUEST_CHANGES", note: "" }), /what should change/);
  await svc.decideBoq(pid, { decision: "REQUEST_CHANGES", note: "Use 5% wastage on cement" });

  as(pm);
  const draft = await svc.getProjectBoq(pid);
  assert.equal(draft?.current?.status, "DRAFT");
  assert.equal(draft?.current?.decisionNote, "Use 5% wastage on cement");
  const fd = draft?.current?.items.find((i) => i.code === "FD-01");
  await svc.saveBoqItem(pid, fd!.id, item({ taskId: ids.task, rateLines: JSON.stringify([{ materialId: ids.cement, consumptionPerUnit: 0.1, wastagePercent: 5, rate: 1650 }]) }));
  await svc.submitBoq(pid);

  // Another client of the system cannot decide.
  as(client2);
  await assert.rejects(svc.decideBoq(pid, { decision: "APPROVE", note: "" }), /do not have access/);

  as(client);
  const result = await svc.decideBoq(pid, { decision: "APPROVE", note: "" });
  assert.deepEqual([result.locked, result.activated], [true, true]);
  assert.equal((await prisma.project.findUnique({ where: { id: pid } }))?.status, "ACTIVE");
  as(pm);
  const locked = await svc.getProjectBoq(pid);
  // 0.1 × 1.05 × 1650 = 173.25 → 17,325 + 12,000 + 3,000 = 32,325
  assert.equal(locked?.baselineTotal, 32325 + 50000 + 70000);
  assert.equal(locked?.canEdit, false);
  await assert.rejects(svc.saveBoqItem(pid, null, item({ code: "FD-04" })), /budget change request/);
  assert.ok(await prisma.auditLog.findFirst({ where: { action: "PROJECT_ACTIVATED", entityId: pid } }));
});

test("TC-164 active project without a cost baseline shows the legacy banner", async () => {
  const legacy = await mkProject("Old Tower", [pm], null);
  await prisma.project.update({ where: { id: legacy }, data: { status: "ACTIVE", baselineVersion: 1 } });
  as(pm);
  const status = await svc.getBaselineStatus(legacy);
  assert.equal(status.legacyWithoutCostBaseline, true);
  await svc.saveBoqItem(legacy, null, item());
  await assert.rejects(svc.submitBoq(legacy), /no client yet/);
  assert.equal((await prisma.project.findUnique({ where: { id: legacy } }))?.status, "ACTIVE");
});

const reqId = async (code: string) => (await prisma.budgetChangeRequest.findFirstOrThrow({ where: { projectId: pid, code } })).id;

test("TC-165 supervisor raises a change; PM approves within the limit: new locked version", async () => {
  as(sup);
  await assert.rejects(svc.requestBudgetChange(pid, { itemCode: "EX-01", amount: "-60000", reason: "Reduce excavation scope" }), /below zero/);
  await assert.rejects(svc.requestBudgetChange(pid, { itemCode: "EX-01", amount: "0", reason: "Reduce excavation scope" }), /whole rupees/);
  const request = await svc.requestBudgetChange(pid, { itemCode: "EX-01", amount: "12000", reason: "Rock at 6 ft needs a breaker" });
  assert.equal(request.code, "BCR-0001");
  await assert.rejects(svc.decideBudgetChangeAsPm(pid, request.id, { decision: "APPROVE", note: "" }), /Forbidden/);

  as(client);
  assert.equal((await svc.getProjectBudgetChanges(pid))?.requests.length, 0);

  as(pm);
  const result = await svc.decideBudgetChangeAsPm(pid, request.id, { decision: "APPROVE", note: "" });
  assert.equal(result.outcome, "APPROVED");
  const boq = await svc.getProjectBoq(pid);
  assert.deepEqual(boq?.versions.map((v) => [v.versionNumber, v.status, v.changeCode]), [[2, "LOCKED", "BCR-0001"], [1, "ARCHIVED", null]]);
  assert.equal(boq?.current?.total, 152325 + 12000);
  assert.equal(boq?.current?.items.find((i) => i.code === "EX-01")?.adjustment, 12000);
  assert.equal(boq?.baselineTotal, 152325);
});

test("TC-166 PM rejects with a reason; the client never sees rejected requests", async () => {
  as(pm);
  const request = await svc.requestBudgetChange(pid, { itemCode: "EW-01", amount: "8000", reason: "Gate design upgrade by PM" });
  await assert.rejects(svc.decideBudgetChangeAsPm(pid, request.id, { decision: "REJECT", note: "" }), /reason for rejecting/);
  await svc.decideBudgetChangeAsPm(pid, request.id, { decision: "REJECT", note: "Not in scope" });
  await assert.rejects(svc.decideBudgetChangeAsPm(pid, request.id, { decision: "APPROVE", note: "" }), /not waiting for the Project Manager/);
  as(client);
  assert.equal((await svc.getProjectBudgetChanges(pid))?.requests.some((r) => r.code === "BCR-0002"), false);
});

test("TC-167 above the 10% limit the Client must approve", async () => {
  as(sup);
  const request = await svc.requestBudgetChange(pid, { itemCode: "FD-01", amount: "5000", reason: "Extra PCC under the lift pit" });
  as(pm);
  const pmResult = await svc.decideBudgetChangeAsPm(pid, request.id, { decision: "APPROVE", note: "Needed for the lift" });
  // 164,325 + 5,000 = 169,325 > 152,325 × 1.10 = 167,558
  assert.equal(pmResult.outcome, "PENDING_CLIENT");
  assert.equal((await svc.getProjectBoq(pid))?.current?.versionNumber, 2);

  as(client2);
  await assert.rejects(svc.decideBudgetChangeAsClient(pid, request.id, { decision: "APPROVE", note: "" }), /do not have access/);
  as(client);
  const view = await svc.getProjectBudgetChanges(pid);
  assert.equal(view?.requests.find((r) => r.code === "BCR-0003")?.status, "PENDING_CLIENT");
  assert.equal(view?.canDecideClient, true);
  const result = await svc.decideBudgetChangeAsClient(pid, request.id, { decision: "APPROVE", note: "" });
  assert.equal(result.outcome, "APPROVED");
  assert.equal((await svc.getProjectBoq(pid))?.current?.total, 169325);
});

test("TC-168 Budget Change Summary for the Client", async () => {
  as(sup);
  const request = await svc.requestBudgetChange(pid, { itemCode: "EW-01", amount: "30000", reason: "Imported gate hardware" });
  as(pm);
  await svc.decideBudgetChangeAsPm(pid, request.id, { decision: "APPROVE", note: "" });
  as(client);
  await svc.decideBudgetChangeAsClient(pid, await reqId("BCR-0004"), { decision: "REJECT", note: "Use local hardware" });

  const view = await svc.getProjectBudgetChanges(pid);
  assert.deepEqual(
    [view?.summary?.baselineTotal, view?.summary?.currentTotal, view?.summary?.difference, view?.summary?.percentOver, view?.summary?.limitAmount],
    [152325, 169325, 17000, 11.2, 167558]
  );
  assert.deepEqual(view?.summary?.approved.map((r) => [r.code, r.clientDecidedBy ?? r.pmDecidedBy]), [["BCR-0001", "pm T"], ["BCR-0003", "client T"]]);
  assert.deepEqual(view?.requests.map((r) => r.code).sort(), ["BCR-0001", "BCR-0003"]);

  as(pm);
  assert.equal((await svc.getProjectBudgetChanges(pid))?.requests.length, 4);
});
