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
