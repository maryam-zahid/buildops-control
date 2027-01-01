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
