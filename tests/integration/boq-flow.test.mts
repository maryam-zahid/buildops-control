import test from "node:test";
import assert from "node:assert/strict";

// Stage 2: rate log, BOQ, Client Approve & Lock, budget changes and the
// project activation gate, through the real services and PostgreSQL.
// Run with: npm run test:integration (needs a *_test database).

const { prisma } = await import("@/lib/prisma");
const svc = {
  ...(await import("@/services/materials.service")),
  ...(await import("@/services/rates.service")),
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
