import test from "node:test";
import assert from "node:assert/strict";

// Module 4 master data (materials, suppliers, equipment) through the real
// services and PostgreSQL. Run with: npm run test:integration
// (needs a *_test database with migrations applied).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/materials.service")),
  ...(await import("@/services/suppliers.service")),
  ...(await import("@/services/equipment.service")),
  ...(await import("@/services/tasks.service")),
  ...(await import("@/services/site-issues.service")),
  ...(await import("@/services/readiness.service")),
};
type TestUser = { id: string; role: string };
const as = (user: TestUser) => {
  (globalThis as typeof globalThis & { __testUser?: TestUser }).__testUser = user;
};

await prisma.$executeRawUnsafe("TRUNCATE users, projects, audit_logs CASCADE");
const mk = (role: string, n: string) => prisma.user.create({ data: { clerkId: n, firstName: n, lastName: "T", email: `${n}@t.pk`, role: role as "WORKER" } });
const officer = await mk("PROCUREMENT_OFFICER", "officer");
const pm = await mk("PROJECT_MANAGER", "pm");
const sup = await mk("SITE_SUPERVISOR", "sup");
const worker = await mk("WORKER", "worker");
const pm2 = await mk("PROJECT_MANAGER", "pm2");
const admin = await mk("SYSTEM_ADMIN", "admin");

const mkProject = async (name: string, members: { id: string }[]) => {
  const project = await prisma.project.create({ data: { name, type: "RESIDENTIAL", location: "Isb", floors: 2, coveredArea: 3000, startDate: new Date("2027-01-04T00:00:00Z"), endDate: new Date("2027-12-31T00:00:00Z"), createdById: admin.id } });
  for (const u of members) await prisma.projectMember.create({ data: { projectId: project.id, userId: u.id, addedById: admin.id } });
  return project.id;
};
const pA = await mkProject("Ali Residency", [pm, sup, worker]);
const pB = await mkProject("Bahria Plaza", [pm2]);

const ids: Record<string, string> = {};

test("TC-144 Procurement Officer adds materials with MAT codes; duplicates are refused", async () => {
  as(officer);
  const cement = await svc.createMaterial({ name: "OPC Cement", unit: "bag", category: "Cement" });
  const sand = await svc.createMaterial({ name: "Sand", unit: "cft", category: "Aggregate" });
  ids.cement = cement.id;
  ids.sand = sand.id;
  assert.equal(cement.code, "MAT-0001");
  assert.equal(sand.code, "MAT-0002");

  await assert.rejects(svc.createMaterial({ name: "OPC Cement", unit: "bag", category: "Cement" }), /already exists/);
  // Same name, other unit is a different material.
  const loose = await svc.createMaterial({ name: "OPC Cement", unit: "kg", category: "Cement" });
  assert.equal(loose.code, "MAT-0003");
  await assert.rejects(svc.createMaterial({ name: "X", unit: "bag", category: "Cement" }), /at least 3 characters/);
  await assert.rejects(svc.createMaterial({ name: "Gravel", unit: "bucket", category: "Aggregate" }), /Select the unit/);

  const log = await prisma.auditLog.findFirst({ where: { action: "MATERIAL_CREATED", entityId: cement.id } });
  assert.match(log?.description ?? "", /MAT-0001 OPC Cement/);
});

test("TC-145 materials are edited and deactivated, never deleted; only the officer can change them", async () => {
  as(officer);
  const edited = await svc.updateMaterial(ids.sand, { name: "Ravi Sand", unit: "cft", category: "Aggregate" });
  assert.equal(edited.name, "Ravi Sand");
  assert.equal(edited.code, "MAT-0002");

  await svc.setMaterialActive(ids.sand, false);
  await assert.rejects(svc.setMaterialActive(ids.sand, false), /already inactive/);

  as(pm);
  const list = await svc.getMaterials();
  assert.equal(list.length, 3);
  assert.equal(list.at(-1)?.isActive, false); // inactive sorted last
  await assert.rejects(svc.createMaterial({ name: "Bricks", unit: "nos", category: "Masonry" }), /Forbidden/);

  as(sup);
  await assert.rejects(svc.getMaterials(), /Forbidden/);
});

test("TC-146 suppliers list the catalogue materials they supply; inactive materials cannot be added", async () => {
  as(officer);
  const supplier = await svc.createSupplier({
    name: "Bismillah Traders",
    category: "Cement",
    city: "Rawalpindi",
    contactName: "",
    phone: "0300-5551234",
    materialIds: [ids.cement, ids.cement],
  });
  ids.supplier = supplier.id;
  assert.equal(supplier.code, "SUP-0001");
  assert.equal(supplier.contactName, null);
  assert.deepEqual(supplier.materials.map((m) => m.code), ["MAT-0001"]);

  // Ravi Sand (MAT-0002) was deactivated in TC-145.
  await assert.rejects(
    svc.updateSupplier(supplier.id, { name: "Bismillah Traders", category: "Cement", city: "Rawalpindi", contactName: "Asif", phone: "03005551234", materialIds: [ids.cement, ids.sand] }),
    /Ravi Sand is inactive/
  );
  await assert.rejects(svc.createSupplier({ name: "Bismillah Traders", category: "Cement", city: "Isb", contactName: "", phone: "0300-5551234", materialIds: [ids.cement] }), /already exists/);
  await assert.rejects(svc.createSupplier({ name: "Khan Steel", category: "Steel", city: "Isb", contactName: "", phone: "12345", materialIds: [] }), /mobile number|at least one material/);

  // A material that became inactive after being linked may stay on the supplier.
  await svc.setMaterialActive(ids.sand, true);
  await svc.updateSupplier(supplier.id, { name: "Bismillah Traders", category: "Cement", city: "Rawalpindi", contactName: "Asif", phone: "03005551234", materialIds: [ids.cement, ids.sand] });
  await svc.setMaterialActive(ids.sand, false);
  const kept = await svc.updateSupplier(supplier.id, { name: "Bismillah Traders", category: "Cement and sand", city: "Rawalpindi", contactName: "Asif", phone: "03005551234", materialIds: [ids.cement, ids.sand] });
  assert.equal(kept.materials.length, 2);
  assert.equal(kept.category, "Cement and sand");
});

test("TC-147 suppliers are deactivated instead of deleted; the PM can only view", async () => {
  as(officer);
  await svc.setSupplierActive(ids.supplier, false);
  as(pm);
  const [only] = await svc.getSuppliers();
  assert.equal(only.isActive, false);
  assert.equal((await svc.getSupplier(ids.supplier))?.name, "Bismillah Traders");
  await assert.rejects(svc.setSupplierActive(ids.supplier, true), /Forbidden/);
  assert.equal((await svc.getActiveMaterialOptions()).length, 2); // Ravi Sand inactive
  assert.equal(await prisma.auditLog.count({ where: { entityType: "Supplier" } }), 4);
});

test("TC-148 equipment register: EQ codes, rent rule, breakdown and repair history", async () => {
  as(officer);
  await assert.rejects(svc.createEquipment({ name: "Crane 20 ton", ownership: "RENTED", dailyRent: "" }), /daily rent/);
  const mixer = await svc.createEquipment({ name: "Concrete mixer", ownership: "OWNED", dailyRent: "" });
  const crane = await svc.createEquipment({ name: "Crane 20 ton", ownership: "RENTED", dailyRent: "25000" });
  ids.mixer = mixer.id;
  ids.crane = crane.id;
  assert.equal(mixer.code, "EQ-0001");
  assert.equal(crane.code, "EQ-0002");
  assert.equal(crane.dailyRent, 25000);
  assert.equal(mixer.status, "AVAILABLE");

  await assert.rejects(svc.markEquipmentRepaired(mixer.id, { note: "Nothing to fix" }), /Only equipment under repair/);
  await svc.recordEquipmentBreakdown(mixer.id, { note: "Drum motor burnt in store" });
  await assert.rejects(svc.recordEquipmentBreakdown(mixer.id, { note: "Again" }), /already under repair|at least 5/);
  await assert.rejects(svc.setEquipmentActive(mixer.id, false), /only when it is available/);
  const repaired = await svc.markEquipmentRepaired(mixer.id, { note: "Motor rewound" });
  assert.equal(repaired.status, "AVAILABLE");

  const detail = await svc.getEquipmentDetail(mixer.id);
  assert.deepEqual(detail?.events.map((event) => event.type), ["REPAIRED", "BREAKDOWN"]);
  assert.equal(detail?.events[1].recordedBy, "officer T");
});

test("TC-149 only the Procurement Officer changes the register; idle equipment can be retired", async () => {
  as(pm);
  assert.equal((await svc.getEquipmentList()).length, 2);
  await assert.rejects(svc.recordEquipmentBreakdown(ids.crane, { note: "Hydraulic leak" }), /Forbidden/);
  await assert.rejects(svc.createEquipment({ name: "Vibrator", ownership: "OWNED", dailyRent: "" }), /Forbidden/);

  as(officer);
  const retired = await svc.setEquipmentActive(ids.crane, false);
  assert.equal(retired.isActive, false);
  await svc.setEquipmentActive(ids.crane, true);
  assert.equal(await prisma.auditLog.count({ where: { entityType: "Equipment" } }), 6);
});

const taskFields = (phaseId: string, name: string) => ({ phaseId, name, floor: "", zone: "", priority: "MEDIUM", durationDays: "3", plannedEffort: "3", plannedQuantity: "10", unit: "cum", requiresHoldPoint: "", drawingReference: "" });

test("TC-150 PM allocates equipment to a task; overlapping bookings are refused (FR-10)", async () => {
  as(pm);
  const phase = await svc.createPhase(pA, { name: "Foundation" });
  ids.pour = (await svc.createTask(pA, taskFields(phase.id, "Foundation pour"))).id;
  ids.walls = (await svc.createTask(pA, taskFields(phase.id, "Plinth walls"))).id;
  as(pm2);
  const phaseB = await svc.createPhase(pB, { name: "Basement" });
  ids.excavation = (await svc.createTask(pB, taskFields(phaseB.id, "Basement excavation"))).id;

  as(pm);
  await svc.allocateEquipment(pA, ids.pour, { equipmentId: ids.mixer, fromDate: "2027-02-01", toDate: "2027-02-05" });
  let panel = await svc.getTaskEquipment(pA, ids.pour);
  assert.equal(panel?.allocations[0].code, "EQ-0001");
  assert.equal(panel?.allocations[0].status, "IN_USE");

  await assert.rejects(svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.mixer, fromDate: "2027-02-05", toDate: "2027-02-08" }), /busy from 2027-02-01 to 2027-02-05/);
  await assert.rejects(svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.mixer, fromDate: "2027-02-09", toDate: "2027-02-08" }), /cannot be before/);
  await svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.mixer, fromDate: "2027-02-06", toDate: "2027-02-08" });

  // A PM only allocates on their own project; supervisors cannot allocate.
  await assert.rejects(svc.allocateEquipment(pB, ids.excavation, { equipmentId: ids.crane, fromDate: "2027-02-01", toDate: "2027-02-02" }), /do not have access/);
  as(sup);
  await assert.rejects(svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.crane, fromDate: "2027-03-01", toDate: "2027-03-02" }), /Forbidden/);
  panel = await svc.getTaskEquipment(pA, ids.walls);
  assert.equal(panel?.allocations.length, 1);
});

test("TC-151 other projects' bookings show only their dates", async () => {
  as(pm2);
  const panel = await svc.getTaskEquipment(pB, ids.excavation);
  const mixer = panel?.options.find((option) => option.code === "EQ-0001");
  assert.deepEqual(mixer?.busy.map((b) => b.label), ["Another project", "Another project"]);
  const detail = await svc.getEquipmentDetail(ids.mixer);
  assert.equal(detail?.bookings[0].taskName, null);
  assert.equal(detail?.bookings[0].visible, false);

  as(officer);
  const full = await svc.getEquipmentDetail(ids.mixer);
  assert.deepEqual(full?.bookings.map((b) => b.taskName).sort(), ["Foundation pour", "Plinth walls"]);
});

test("TC-152 release keeps history and frees the machine; under repair it cannot be booked", async () => {
  as(pm);
  const pourPanel = await svc.getTaskEquipment(pA, ids.pour);
  await svc.releaseEquipmentAllocation(pA, pourPanel!.allocations[0].id);
  await assert.rejects(svc.releaseEquipmentAllocation(pA, pourPanel!.allocations[0].id), /already released/);
  assert.equal((await prisma.equipment.findUnique({ where: { id: ids.mixer } }))?.status, "IN_USE"); // walls booking still open

  const wallsPanel = await svc.getTaskEquipment(pA, ids.walls);
  await svc.releaseEquipmentAllocation(pA, wallsPanel!.allocations[0].id);
  assert.equal((await prisma.equipment.findUnique({ where: { id: ids.mixer } }))?.status, "AVAILABLE");
  assert.equal((await svc.getTaskEquipment(pA, ids.pour))?.allocations[0].releasedBy, "pm T");

  as(officer);
  await svc.recordEquipmentBreakdown(ids.crane, { note: "Hydraulic leak in yard" });
  as(pm);
  assert.equal((await svc.getTaskEquipment(pA, ids.walls))?.options.some((o) => o.code === "EQ-0002"), false);
  await assert.rejects(svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.crane, fromDate: "2027-03-01", toDate: "2027-03-02" }), /under repair/);
  as(officer);
  await svc.markEquipmentRepaired(ids.crane, { note: "Seal replaced" });
});

test("TC-153 supervisor reports a breakdown on an allocated machine: it goes under repair with history", async () => {
  await prisma.project.update({ where: { id: pA }, data: { status: "ACTIVE" } });
  as(pm);
  await svc.setTaskSupervisor(pA, { taskId: ids.walls, supervisorId: sup.id });
  await svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.mixer, fromDate: "2027-03-01", toDate: "2027-03-05" });

  as(sup);
  const base = { taskId: ids.walls, type: "EQUIPMENT_BREAKDOWN", description: "Mixer drum stopped turning mid pour", equipmentName: "", estimatedDelayDays: "" };
  await assert.rejects(svc.reportSiteIssue({ ...base, equipmentId: ids.crane }), /allocated to this task/);
  const issue = await svc.reportSiteIssue({ ...base, equipmentId: ids.mixer });
  assert.equal(issue.equipmentUnderRepair, true);
  assert.equal(issue.equipmentName, "EQ-0001 Concrete mixer");

  as(officer);
  const detail = await svc.getEquipmentDetail(ids.mixer);
  assert.equal(detail?.status, "UNDER_REPAIR");
  assert.equal(detail?.events[0].siteIssueCode, issue.code);
  assert.equal(detail?.events[0].recordedBy, "sup T");

  // A second report on the same machine links the issue but adds no new breakdown event.
  as(sup);
  const again = await svc.reportSiteIssue({ ...base, description: "Still not working after restart", equipmentId: ids.mixer });
  assert.equal(again.equipmentUnderRepair, false);

  // Small tools outside the register are still named in text.
  const tool = await svc.reportSiteIssue({ ...base, description: "Poker vibrator motor failed", equipmentName: "Vibrator V-02" });
  assert.equal(tool.equipmentName, "Vibrator V-02");

  as(pm);
  const readiness = await svc.getTaskReadiness(pA, ids.walls);
  assert.ok(readiness?.readiness.warnings.some((w) => w.key === "SITE_ISSUE" && w.evidence.some((e) => e.label === issue.code)));
});

test("TC-154 officer marks repaired: back in use, site issues stay open for the supervisor", async () => {
  as(officer);
  const result = await svc.markEquipmentRepaired(ids.mixer, { note: "False alarm: drum belt was loose, tightened" });
  assert.equal(result.status, "IN_USE");
  assert.equal(result.openIssues, 2);
  as(sup);
  const open = (await svc.getMySiteIssues()).filter((i) => i.status === "OPEN" && i.equipmentName === "EQ-0001 Concrete mixer");
  assert.equal(open.length, 2);
  await svc.resolveSiteIssue({ issueId: open[0].id, resolutionNote: "Mixer repaired by procurement" });
});

test("TC-155 officer breakdown raises a site issue on each booked active task", async () => {
  as(pm);
  await svc.allocateEquipment(pA, ids.walls, { equipmentId: ids.crane, fromDate: "2027-04-01", toDate: "2027-04-03" });
  as(pm2);
  await svc.allocateEquipment(pB, ids.excavation, { equipmentId: ids.crane, fromDate: "2027-04-10", toDate: "2027-04-12" });

  as(officer);
  const result = await svc.recordEquipmentBreakdown(ids.crane, { note: "Boom cable frayed" });
  // Bahria Plaza is still in planning, so only the Ali Residency task gets an issue.
  assert.deepEqual(result.siteIssues.map((i) => i.taskName), ["Plinth walls"]);
  const raised = await prisma.siteIssue.findFirst({ where: { code: result.siteIssues[0].code, projectId: pA } });
  assert.equal(raised?.type, "EQUIPMENT_BREAKDOWN");
  assert.equal(raised?.equipmentId, ids.crane);
  assert.equal(raised?.reportedById, officer.id);
  assert.match(raised?.description ?? "", /EQ-0002 Crane 20 ton broke down .*Boom cable frayed/);

  // The task supervisor sees it in their issue list.
  as(sup);
  assert.ok((await svc.getMySiteIssues()).some((i) => i.code === raised?.code));
});
