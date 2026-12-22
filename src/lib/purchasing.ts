/* ========================================
   PURCHASING, RECEIPTS, THREE-WAY MATCH AND PAYMENTS (M4 / M5)
   Pure functions with no framework imports, so they run in
   node:test and can be reused by the future Prisma services.
======================================== */

export type OrderLineInput = { materialId: string; quantity: number; rate: number };
export type ReceiptLineInput = { materialId: string; accepted: number; rejected: number };
export type PurchaseOrderState = "DRAFT" | "ISSUED" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";
export type PurchaseOrderAction = "ISSUE" | "CANCEL" | "RECEIVE" | "EDIT";

export function lineAmount(line: { quantity: number; rate: number }) {
  return Math.round(line.quantity * line.rate);
}

export function linesTotal(lines: readonly { quantity: number; rate: number }[]) {
  return lines.reduce((sum, line) => sum + lineAmount(line), 0);
}

/* Which actions a purchase order allows in each status. */
export function canPurchaseOrder(status: PurchaseOrderState, action: PurchaseOrderAction) {
  switch (action) {
    case "EDIT":
    case "ISSUE":
      return status === "DRAFT";
    case "CANCEL":
      return status === "DRAFT" || status === "ISSUED";
    case "RECEIVE":
      return status === "ISSUED" || status === "PARTIALLY_RECEIVED";
  }
}

export function validatePurchaseOrder(input: {
  supplierId: string;
  orderDate: string;
  expectedOn: string;
  lines: readonly OrderLineInput[];
}) {
  const errors: Record<string, string> = {};

  if (!input.supplierId) {
    errors.supplierId = "Choose a supplier.";
  }

  if (!input.expectedOn) {
    errors.expectedOn = "Enter the expected delivery date.";
  } else if (input.expectedOn < input.orderDate) {
    errors.expectedOn = "Expected delivery cannot be before the order date.";
  }

  if (input.lines.length === 0) {
    errors.lines = "Add at least one material.";
  }

  input.lines.forEach((line, index) => {
    if (!(line.quantity > 0)) {
      errors[`line-${index}`] = "Quantity must be more than zero.";
    } else if (!(line.rate > 0)) {
      errors[`line-${index}`] = "Rate must be more than zero.";
    }
  });

  return errors;
}

/* Accepted and rejected quantities received so far, per material. */
export function receivedByMaterial(receipts: readonly { lines: readonly ReceiptLineInput[] }[]) {
  const totals = new Map<string, { accepted: number; rejected: number }>();

  for (const receipt of receipts) {
    for (const line of receipt.lines) {
      const current = totals.get(line.materialId) ?? { accepted: 0, rejected: 0 };
      totals.set(line.materialId, {
        accepted: current.accepted + line.accepted,
        rejected: current.rejected + line.rejected,
      });
    }
  }

  return totals;
}

/* Ordered, accepted so far and still outstanding for each PO line.
   Rejected goods do not count: the supplier replaces them. */
export function outstandingLines(
  lines: readonly OrderLineInput[],
  receipts: readonly { lines: readonly ReceiptLineInput[] }[]
) {
  const received = receivedByMaterial(receipts);

  return lines.map((line) => {
    const done = received.get(line.materialId) ?? { accepted: 0, rejected: 0 };

    return {
      materialId: line.materialId,
      ordered: line.quantity,
      rate: line.rate,
      accepted: done.accepted,
      rejected: done.rejected,
      outstanding: Math.max(0, line.quantity - done.accepted),
    };
  });
}

/* Goods receipt: accepted + rejected ≤ outstanding on every line,
   a reason for any rejection, and at least one quantity. */
export function validateReceipt(input: {
  date: string;
  today: string;
  lines: readonly (ReceiptLineInput & { outstanding: number; rejectReason: string })[];
}) {
  const errors: Record<string, string> = {};

  if (!input.date) {
    errors.date = "Enter the receipt date.";
  } else if (input.date > input.today) {
    errors.date = "A receipt cannot be dated in the future.";
  }

  input.lines.forEach((line, index) => {
    if (line.accepted < 0 || line.rejected < 0 || !Number.isFinite(line.accepted) || !Number.isFinite(line.rejected)) {
      errors[`line-${index}`] = "Quantities cannot be negative.";
    } else if (line.accepted + line.rejected > line.outstanding) {
      errors[`line-${index}`] = `Accepted + rejected cannot be more than the outstanding quantity (${line.outstanding}).`;
    } else if (line.rejected > 0 && line.rejectReason.trim().length < 5) {
      errors[`line-${index}`] = "Give a reason for the rejected quantity (at least 5 characters).";
    }
  });

  if (!input.lines.some((line) => line.accepted > 0 || line.rejected > 0)) {
    errors.lines = "Enter a received quantity on at least one line.";
  }

  return errors;
}

/* Status of an issued PO after its receipts. */
export function statusAfterReceipts(
  lines: readonly OrderLineInput[],
  receipts: readonly { lines: readonly ReceiptLineInput[] }[]
): PurchaseOrderState {
  const rows = outstandingLines(lines, receipts);

  if (rows.every((row) => row.outstanding === 0)) {
    return "RECEIVED";
  }

  return rows.some((row) => row.accepted > 0) ? "PARTIALLY_RECEIVED" : "ISSUED";
}

/* ---------- Three-way match: purchase order, goods receipt, invoice ---------- */

export type MatchResult = "MATCHED" | "QUANTITY_MISMATCH" | "RATE_MISMATCH" | "NOT_ON_PO";

export type MatchLine = {
  materialId: string;
  ordered: number;
  poRate: number | null;
  received: number;
  alreadyInvoiced: number;
  invoiced: number;
  invoiceRate: number;
  result: MatchResult;
};

/* A line matches when its rate equals the PO rate and the quantity
   billed (with earlier invoices on this PO) is not more than the
   accepted quantity received. */
export function matchInvoice(
  orderLines: readonly OrderLineInput[],
  receipts: readonly { lines: readonly ReceiptLineInput[] }[],
  invoiceLines: readonly OrderLineInput[],
  earlierInvoices: readonly { lines: readonly OrderLineInput[] }[] = []
) {
  const received = receivedByMaterial(receipts);
  const billedBefore = new Map<string, number>();

  for (const invoice of earlierInvoices) {
    for (const line of invoice.lines) {
      billedBefore.set(line.materialId, (billedBefore.get(line.materialId) ?? 0) + line.quantity);
    }
  }

  const lines: MatchLine[] = invoiceLines.map((line) => {
    const order = orderLines.find((item) => item.materialId === line.materialId);
    const accepted = received.get(line.materialId)?.accepted ?? 0;
    const before = billedBefore.get(line.materialId) ?? 0;

    let result: MatchResult = "MATCHED";

    if (!order) {
      result = "NOT_ON_PO";
    } else if (line.rate !== order.rate) {
      result = "RATE_MISMATCH";
    } else if (before + line.quantity > accepted) {
      result = "QUANTITY_MISMATCH";
    }

    return {
      materialId: line.materialId,
      ordered: order?.quantity ?? 0,
      poRate: order?.rate ?? null,
      received: accepted,
      alreadyInvoiced: before,
      invoiced: line.quantity,
      invoiceRate: line.rate,
      result,
    };
  });

  const overall: MatchResult = lines.find((line) => line.result !== "MATCHED")?.result ?? "MATCHED";

  return { lines, overall };
}

export function validateSupplierInvoice(input: {
  poCode: string;
  supplierInvoiceNo: string;
  date: string;
  dueOn: string;
  today: string;
  duplicateNumber: boolean;
  lines: readonly OrderLineInput[];
}) {
  const errors: Record<string, string> = {};

  if (!input.poCode) {
    errors.poCode = "Choose the purchase order.";
  }

  if (input.supplierInvoiceNo.trim().length < 2) {
    errors.supplierInvoiceNo = "Enter the supplier's invoice number.";
  } else if (input.duplicateNumber) {
    errors.supplierInvoiceNo = "This supplier invoice number is already recorded for the supplier.";
  }

  if (!input.date) {
    errors.date = "Enter the invoice date.";
  } else if (input.date > input.today) {
    errors.date = "The invoice date cannot be in the future.";
  }

  if (!input.dueOn) {
    errors.dueOn = "Enter the due date.";
  } else if (input.date && input.dueOn < input.date) {
    errors.dueOn = "The due date cannot be before the invoice date.";
  }

  if (!input.lines.some((line) => line.quantity > 0)) {
    errors.lines = "Enter a billed quantity on at least one line.";
  }

  input.lines.forEach((line, index) => {
    if (line.quantity < 0 || line.rate < 0) {
      errors[`line-${index}`] = "Quantity and rate cannot be negative.";
    } else if (line.quantity > 0 && !(line.rate > 0)) {
      errors[`line-${index}`] = "Enter the billed rate.";
    }
  });

  return errors;
}

/* ---------- Payments (records only, no money is moved) ---------- */

export function paidAmount(payments: readonly { invoiceCode: string; amount: number }[], invoiceCode: string) {
  return payments.filter((payment) => payment.invoiceCode === invoiceCode).reduce((sum, payment) => sum + payment.amount, 0);
}

export function paymentStatus(total: number, paid: number): "UNPAID" | "PARTIALLY_PAID" | "PAID" {
  if (paid <= 0) {
    return "UNPAID";
  }

  return paid >= total ? "PAID" : "PARTIALLY_PAID";
}

export function validatePayment(input: {
  amount: number;
  balance: number;
  date: string;
  today: string;
  method: string;
  reference: string;
}) {
  const errors: Record<string, string> = {};

  if (!(input.amount > 0)) {
    errors.amount = "Amount must be more than zero.";
  } else if (input.amount > input.balance) {
    errors.amount = `Amount cannot be more than the balance (${input.balance}).`;
  }

  if (!input.date) {
    errors.date = "Enter the payment date.";
  } else if (input.date > input.today) {
    errors.date = "A payment record cannot be dated in the future.";
  }

  if (!input.method) {
    errors.method = "Choose the payment method.";
  } else if (input.method !== "CASH" && input.reference.trim().length < 3) {
    errors.reference = "Enter the cheque number or bank reference.";
  }

  return errors;
}

/* ---------- Equipment ---------- */

export type EquipmentState = "AVAILABLE" | "IN_USE" | "UNDER_REPAIR";
export type EquipmentAction = "ALLOCATE" | "RELEASE" | "BREAKDOWN" | "REPAIRED";

export function canEquipment(status: EquipmentState, action: EquipmentAction) {
  switch (action) {
    case "ALLOCATE":
      return status === "AVAILABLE";
    case "RELEASE":
      return status === "IN_USE";
    case "BREAKDOWN":
      return status !== "UNDER_REPAIR";
    case "REPAIRED":
      return status === "UNDER_REPAIR";
  }
}

export function nextEquipmentStatus(action: EquipmentAction): EquipmentState {
  return action === "ALLOCATE" ? "IN_USE" : action === "BREAKDOWN" ? "UNDER_REPAIR" : "AVAILABLE";
}

export function validateAllocation(input: { taskName: string; from: string; to: string }) {
  const errors: Record<string, string> = {};

  if (!input.taskName) {
    errors.taskName = "Choose the task.";
  }

  if (!input.from) {
    errors.from = "Enter the start date.";
  }

  if (!input.to) {
    errors.to = "Enter the end date.";
  } else if (input.from && input.to < input.from) {
    errors.to = "The end date cannot be before the start date.";
  }

  return errors;
}

/* ---------- Rate log ---------- */

export const RATE_ALERT_PERCENT = 10;

export function isLargeRateChange(previous: number, next: number) {
  if (previous <= 0) {
    return false;
  }

  return Math.abs((next - previous) / previous) * 100 > RATE_ALERT_PERCENT;
}

export function nextCode(prefix: string, codes: readonly string[], width = 4) {
  const highest = codes.reduce((max, code) => {
    const number = Number(code.replace(`${prefix}-`, ""));

    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);

  return `${prefix}-${String(highest + 1).padStart(width, "0")}`;
}
