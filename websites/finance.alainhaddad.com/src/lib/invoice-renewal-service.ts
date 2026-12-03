import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { invoiceTotal } from "@/lib/invoice";
import { addYearsIso, renewalAction } from "@/lib/invoice-renewal";

type Tx = Prisma.TransactionClient;

/** Safe to show to the user. */
export class RenewalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RenewalError";
  }
}

/**
 * Keep an invoice's renewal reminder in step with its stored status.
 * Call inside the transaction that changed the payments and the status.
 */
export async function syncRenewalForInvoice(tx: Tx, invoiceId: string): Promise<void> {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      householdId: true,
      customerId: true,
      dueDate: true,
      status: true,
      recurrence: true,
      renewalSource: { select: { id: true, status: true } },
    },
  });
  if (!invoice) {
    return;
  }

  const action = renewalAction({
    recurrence: invoice.recurrence,
    status: invoice.status,
    existing: invoice.renewalSource,
  });

  if (action === "create") {
    await tx.invoiceRenewal.create({
      data: {
        householdId: invoice.householdId,
        customerId: invoice.customerId,
        sourceInvoiceId: invoice.id,
        nextDate: addYearsIso(invoice.dueDate),
      },
    });
    return;
  }

  if (action === "remove" && invoice.renewalSource) {
    await tx.invoiceRenewal.delete({ where: { id: invoice.renewalSource.id } });
  }
}

/** Mark a pending renewal as issued. Throws when it is missing, used, or in another household. */
export async function issueRenewal(
  tx: Tx,
  input: { renewalId: string; householdId: string; issuedInvoiceId: string }
): Promise<void> {
  const result = await tx.invoiceRenewal.updateMany({
    where: { id: input.renewalId, householdId: input.householdId, status: "PENDING" },
    data: { status: "ISSUED", issuedInvoiceId: input.issuedInvoiceId },
  });
  if (result.count !== 1) {
    throw new RenewalError("That renewal reminder was not found or was already used.");
  }
}

/** Stop repeating: the reminder is kept as dismissed so it is never recreated. */
export async function dismissRenewal(
  householdId: string,
  renewalId: string
): Promise<boolean> {
  const result = await prisma.invoiceRenewal.updateMany({
    where: { id: renewalId, householdId, status: "PENDING" },
    data: { status: "DISMISSED" },
  });
  return result.count === 1;
}

export type PendingRenewalView = {
  id: string;
  customerId: string;
  customerName: string;
  nextDate: string;
  sourceInvoiceNumber: string;
  description: string;
  totalMinor: number;
};

function describeLines(lines: { description: string }[]): string {
  const [first, ...rest] = lines;
  if (!first) {
    return "Invoice";
  }
  return rest.length > 0 ? `${first.description} + ${rest.length} more` : first.description;
}

export async function listPendingRenewals(householdId: string): Promise<PendingRenewalView[]> {
  const rows = await prisma.invoiceRenewal.findMany({
    where: { householdId, status: "PENDING" },
    include: {
      customer: { select: { name: true } },
      sourceInvoice: {
        select: {
          number: true,
          taxBps: true,
          lines: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
    orderBy: { nextDate: "asc" },
  });

  return rows.map((row) => ({
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer.name,
    nextDate: row.nextDate,
    sourceInvoiceNumber: row.sourceInvoice.number,
    description: describeLines(row.sourceInvoice.lines),
    totalMinor: invoiceTotal(row.sourceInvoice.lines, row.sourceInvoice.taxBps),
  }));
}

export type RenewalReissueSource = {
  id: string;
  customerId: string;
  businessId: string | null;
  nextDate: string;
  notes: string;
  lines: {
    description: string;
    categoryId: string | null;
    quantity: number;
    unitAmount: number;
    discountAmount: number;
  }[];
};

/** Everything the invoice builder needs to re-issue a pending renewal. */
export async function loadRenewalForReissue(
  householdId: string,
  renewalId: string
): Promise<RenewalReissueSource | null> {
  const row = await prisma.invoiceRenewal.findFirst({
    where: { id: renewalId, householdId, status: "PENDING" },
    include: {
      sourceInvoice: {
        select: {
          businessId: true,
          notes: true,
          lines: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    customerId: row.customerId,
    businessId: row.sourceInvoice.businessId,
    nextDate: row.nextDate,
    notes: row.sourceInvoice.notes,
    lines: row.sourceInvoice.lines.map((line) => ({
      description: line.description,
      categoryId: line.categoryId,
      quantity: line.quantity,
      unitAmount: line.unitAmount,
      discountAmount: line.discountAmount,
    })),
  };
}
