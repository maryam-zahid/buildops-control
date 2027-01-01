import test from "node:test";
import assert from "node:assert/strict";

// Module 4 master data (materials, suppliers, equipment) through the real
// services and PostgreSQL. Run with: npm run test:integration
// (needs a *_test database with migrations applied).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/materials.service")),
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
