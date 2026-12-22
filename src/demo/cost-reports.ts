import { calculateItemCost, rateVariance } from "@/lib/boq";
import { linesTotal } from "@/lib/purchasing";
import { clientInvoiceStatus } from "@/lib/project-rules";
import { demoMaterials, getDemoMaterialByName } from "@/demo/materials";
import { committedOrders, getSupplier, invoiceSummaries, rateHistory } from "@/demo/procurement";
import { clientPaid } from "@/demo/project-records";

import type { BoqItem, CostDemoState } from "@/types/boq.types";
import type { ProcurementDemoState } from "@/types/procurement.types";
import type { ProjectRecordsDemoState } from "@/types/project-records.types";

/* ========================================
   COST REPORTS (K7) AND COST HEADLINES (P1)
   Derived only from the shared demo state: BOQ baseline (budget),
   purchase orders (committed), recorded supplier payments and
   labour / other cost entries (actual), and client billing.
======================================== */

export type ReportFilter = { phase: string; from: string; to: string };

const inRange = (date: string, filter: ReportFilter) => (!filter.from || date >= filter.from) && (!filter.to || date <= filter.to);

/* Planned material quantity and amount per catalogue material for BOQ items. */
export function boqMaterialBudget(items: readonly BoqItem[]) {
  const budget = new Map<string, { quantity: number; amount: number; rate: number; byPhase: Map<string, number> }>();

  for (const item of items) {
    if (item.isLumpSum) {
      continue;
    }

    for (const line of item.rateLines) {
      const material = getDemoMaterialByName(line.materialName);

      if (!material) {
        continue;
      }

      const quantity = item.quantity * line.consumptionPerUnit * (1 + line.wastagePercent / 100);
      const amount = quantity * line.rate;
      const current = budget.get(material.id) ?? { quantity: 0, amount: 0, rate: line.rate, byPhase: new Map<string, number>() };

      current.quantity += quantity;
      current.amount += amount;
      current.byPhase.set(item.phase, (current.byPhase.get(item.phase) ?? 0) + amount);
      budget.set(material.id, current);
    }
  }

  return budget;
}

function paidByMaterial(procurement: ProcurementDemoState, filter: ReportFilter) {
  const paid = new Map<string, number>();

  for (const summary of invoiceSummaries(procurement)) {
    if (summary.invoice.status === "VOID" || summary.total === 0) {
      continue;
    }

    const payments = procurement.payments.filter((payment) => payment.invoiceCode === summary.invoice.code && inRange(payment.date, filter));
    const amount = payments.reduce((sum, payment) => sum + payment.amount, 0);

    // Spread the payment over invoice lines by line value.
    for (const line of summary.invoice.lines) {
      const share = (line.quantity * line.rate) / summary.total;
      paid.set(line.materialId, (paid.get(line.materialId) ?? 0) + amount * share);
    }
  }

  return paid;
}

function committedByMaterial(procurement: ProcurementDemoState, filter: ReportFilter) {
  const committed = new Map<string, { quantity: number; amount: number }>();

  for (const order of committedOrders(procurement).filter((item) => inRange(item.orderDate, filter))) {
    for (const line of order.lines) {
      const current = committed.get(line.materialId) ?? { quantity: 0, amount: 0 };
      committed.set(line.materialId, { quantity: current.quantity + line.quantity, amount: current.amount + line.quantity * line.rate });
    }
  }

  return committed;
}

/* Report 1: budget vs committed vs actual by phase. Material commitments
   and payments are shared over phases by each material's BOQ share. */
export function budgetByPhase(cost: CostDemoState, procurement: ProcurementDemoState, records: ProjectRecordsDemoState, filter: ReportFilter) {
  const phases = [...new Set(cost.items.map((item) => item.phase))].filter((phase) => filter.phase === "ALL" || phase === filter.phase);
  const materials = boqMaterialBudget(cost.items);
  const committed = committedByMaterial(procurement, filter);
  const paid = paidByMaterial(procurement, filter);

  const share = (materialId: string, phase: string) => {
    const budget = materials.get(materialId);
    return budget && budget.amount > 0 ? (budget.byPhase.get(phase) ?? 0) / budget.amount : 0;
  };

  return phases.map((phase) => {
    const items = cost.items.filter((item) => item.phase === phase);
    const budget = items.reduce((sum, item) => sum + calculateItemCost(item).total, 0);
    const entries = records.costEntries.filter((entry) => inRange(entry.date, filter) && items.some((item) => item.code === entry.boqItemCode));
    const labourOther = entries.reduce((sum, entry) => sum + entry.amount, 0);
    const materialCommitted = demoMaterials.reduce((sum, material) => sum + (committed.get(material.id)?.amount ?? 0) * share(material.id, phase), 0);
    const materialPaid = demoMaterials.reduce((sum, material) => sum + (paid.get(material.id) ?? 0) * share(material.id, phase), 0);

    return {
      phase,
      budget: Math.round(budget),
      committed: Math.round(materialCommitted + labourOther),
      actual: Math.round(materialPaid + labourOther),
    };
  });
}

/* Report 2: price variance per material (PO rate vs BOQ rate). */
export function priceVariance(cost: CostDemoState, procurement: ProcurementDemoState, filter: ReportFilter) {
  const materials = boqMaterialBudget(cost.items);
  const committed = committedByMaterial(procurement, filter);

  return demoMaterials
    .map((material) => {
      const budget = materials.get(material.id);
      const order = committed.get(material.id);
      const poRate = order && order.quantity > 0 ? order.amount / order.quantity : 0;
      const boqRate = budget?.rate ?? material.rate;

      return {
        material,
        boqRate,
        poRate: Math.round(poRate * 100) / 100,
        budgetQuantity: Math.round(budget?.quantity ?? 0),
        orderedQuantity: order?.quantity ?? 0,
        variance: order ? Math.round(rateVariance(boqRate, poRate, order.quantity)) : 0,
      };
    })
    .filter((row) => row.budgetQuantity > 0 || row.orderedQuantity > 0);
}

/* Report 3: rate trend as an index (first entry = 100) per material. */
export function rateTrend(procurement: ProcurementDemoState, materialIds: readonly string[]) {
  const dates = [...new Set(procurement.rates.filter((entry) => materialIds.includes(entry.materialId)).map((entry) => entry.date))].sort();

  return {
    dates,
    series: materialIds.map((materialId) => {
      const history = rateHistory(procurement, materialId);
      const base = history[0]?.rate ?? 1;
      let last: number | null = null;

      return {
        materialId,
        values: dates.map((date) => {
          const entry = [...history].reverse().find((item) => item.date <= date);
          last = entry ? Math.round((entry.rate / base) * 1000) / 10 : last;
          return last;
        }),
      };
    }),
  };
}

/* Report 4: supplier payables. */
export function supplierPayables(procurement: ProcurementDemoState, filter: ReportFilter, today: string) {
  const summaries = invoiceSummaries(procurement).filter((summary) => summary.invoice.status !== "VOID" && inRange(summary.invoice.date, filter));

  return procurement.suppliers
    .map((supplier) => {
      const orders = committedOrders(procurement).filter((order) => order.supplierId === supplier.id && inRange(order.orderDate, filter));
      const invoices = summaries.filter((summary) => summary.order?.supplierId === supplier.id);
      const approved = invoices.filter((summary) => summary.invoice.status === "APPROVED");

      return {
        supplier,
        committed: orders.reduce((sum, order) => sum + linesTotal(order.lines), 0),
        invoiced: invoices.reduce((sum, summary) => sum + summary.total, 0),
        approved: approved.reduce((sum, summary) => sum + summary.total, 0),
        paid: invoices.reduce((sum, summary) => sum + summary.paid, 0),
        balance: approved.reduce((sum, summary) => sum + summary.balance, 0),
        overdue: approved.filter((summary) => summary.balance > 0 && summary.invoice.dueOn < today).reduce((sum, summary) => sum + summary.balance, 0),
      };
    })
    .filter((row) => row.committed > 0 || row.invoiced > 0);
}

/* Report 5: client billing and monthly cash in / out. */
export function clientCashFlow(procurement: ProcurementDemoState, records: ProjectRecordsDemoState, filter: ReportFilter, today: string) {
  const invoices = records.clientInvoices.filter((invoice) => inRange(invoice.issuedOn, filter));
  const billed = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const received = invoices.reduce((sum, invoice) => sum + clientPaid(invoice), 0);
  const overdue = invoices
    .filter((invoice) => clientInvoiceStatus(invoice.amount, clientPaid(invoice), invoice.dueOn, today) === "OVERDUE")
    .reduce((sum, invoice) => sum + invoice.amount - clientPaid(invoice), 0);

  const months = new Map<string, { cashIn: number; cashOut: number }>();
  const add = (date: string, key: "cashIn" | "cashOut", amount: number) => {
    if (!inRange(date, filter)) return;
    const month = date.slice(0, 7);
    const current = months.get(month) ?? { cashIn: 0, cashOut: 0 };
    months.set(month, { ...current, [key]: current[key] + amount });
  };

  records.clientInvoices.forEach((invoice) => invoice.payments.forEach((payment) => add(payment.date, "cashIn", payment.amount)));
  procurement.payments.forEach((payment) => add(payment.date, "cashOut", payment.amount));
  records.costEntries.forEach((entry) => add(entry.date, "cashOut", entry.amount));

  return {
    contractValue: records.contractValue,
    billed,
    received,
    outstanding: billed - received,
    overdue,
    months: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, values]) => ({ month, ...values })),
  };
}

/* P1 / K7 headline: budget, committed, actual and remaining. */
export function costHeadline(cost: CostDemoState, procurement: ProcurementDemoState, records: ProjectRecordsDemoState) {
  const budget = cost.items.reduce((sum, item) => sum + calculateItemCost(item).total, 0);
  const labourOther = records.costEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const committed = committedOrders(procurement).reduce((sum, order) => sum + linesTotal(order.lines), 0) + labourOther;
  const actual = procurement.payments.reduce((sum, payment) => sum + payment.amount, 0) + labourOther;

  return { budget, committed, actual, remaining: budget - committed };
}

export function supplierName(procurement: ProcurementDemoState, id: string) {
  return getSupplier(procurement, id)?.name ?? id;
}
