import { InvoicesBoard, type OpenInvoiceItem } from "@/components/invoices-board";
import { prisma } from "@/lib/db";
import {
  invoiceRemainder,
  invoiceTotal,
  lineTotal,
  receiptCopy,
} from "@/lib/invoice";
import { loadRenewalForReissue } from "@/lib/invoice-renewal-service";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { seedBillableCategories } from "@/lib/seed-billable";
import { requireAdult } from "@/lib/session";
import { todayIsoDate } from "@/lib/utils";
import { whatsappInvoiceUrl, whatsappReceiptUrl } from "@/lib/whatsapp";

export default async function WorkInvoicesPage({
  searchParams,
}: {
  searchParams?: Promise<{
    invoiceCustomer?: string;
    serviceId?: string;
    renewalId?: string;
  }>;
}) {
  const { member } = await requireAdult();
  await seedBillableCategories(member.householdId);

  const currency = member.household.booksCurrency || member.household.currency;
  const params = searchParams ? await searchParams : {};
  const today = todayIsoDate();

  const [customers, invoices, businesses, billableCategories, moneyPlaces] =
    await Promise.all([
      prisma.customer.findMany({
        where: { householdId: member.householdId },
        include: { services: { orderBy: { renewalDate: "asc" } } },
        orderBy: { name: "asc" },
      }),
      prisma.invoice.findMany({
        where: {
          householdId: member.householdId,
          status: { in: ["UNPAID", "PARTIAL"] },
        },
        include: {
          customer: true,
          lines: { include: { category: true }, orderBy: { sortOrder: "asc" } },
          payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
        },
        orderBy: [{ dueDate: "asc" }, { issueDate: "desc" }],
      }),
      prisma.business.findMany({
        where: { householdId: member.householdId },
        orderBy: { name: "asc" },
      }),
      prisma.billableCategory.findMany({
        where: { householdId: member.householdId },
        orderBy: { name: "asc" },
      }),
      listMoneyPlaceBalances(member.householdId),
    ]);

  const defaultPlaceId =
    moneyPlaces.find((place) => place.memberId === member.id)?.id ?? moneyPlaces[0]?.id;

  const renewals = customers.flatMap((customer) =>
    customer.services.map((service) => ({ customer, service }))
  );

  const presetService = params.serviceId
    ? renewals.find(({ service }) => service.id === params.serviceId)?.service
    : null;
  const presetCategory =
    presetService &&
    billableCategories.find(
      (row) =>
        row.name.toLowerCase() === presetService.kind.toLowerCase() ||
        (presetService.kind === "EMAIL" && row.name.toLowerCase().includes("email")) ||
        (presetService.kind === "DOMAIN" && row.name.toLowerCase() === "domain") ||
        (presetService.kind === "HOSTING" && row.name.toLowerCase() === "hosting")
    );

  const renewal = params.renewalId
    ? await loadRenewalForReissue(member.householdId, params.renewalId)
    : null;

  const builderInitialLines = renewal
    ? renewal.lines
    : presetService
    ? [
        {
          description: presetService.name,
          categoryId: presetCategory?.id ?? null,
          quantity: 1,
          unitAmount: presetService.price,
          discountAmount: 0,
        },
      ]
    : undefined;

  const openInvoiceItems: OpenInvoiceItem[] = invoices.map((invoice) => {
    const totalMinor = invoiceTotal(invoice.lines, invoice.taxBps);
    const remainderMinor = invoiceRemainder(
      invoice.lines,
      invoice.taxBps,
      invoice.payments
    );
    const wa = whatsappInvoiceUrl({
      phone: invoice.customer.phone,
      customerName: invoice.customer.name,
      invoiceNumber: invoice.number,
      totalMinor,
      currency,
      lines: invoice.lines.map((line) => ({
        description: line.description,
        quantity: line.quantity,
        lineTotal: lineTotal(line),
      })),
    });
    return {
      id: invoice.id,
      number: invoice.number,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      notes: invoice.notes,
      recurrence: invoice.recurrence,
      customerId: invoice.customerId,
      customerName: invoice.customer.name,
      customerPhone: invoice.customer.phone,
      businessId: invoice.businessId,
      totalMinor,
      remainderMinor,
      overdue: invoice.dueDate < today,
      whatsappUrl: wa,
      lines: invoice.lines.map((line) => ({
        id: line.id,
        description: line.description,
        categoryId: line.categoryId,
        categoryName: line.category?.name ?? null,
        quantity: line.quantity,
        unitAmount: line.unitAmount,
        discountAmount: line.discountAmount,
        totalMinor: lineTotal(line),
      })),
      payments: invoice.payments.map((payment) => {
        const copy = receiptCopy({
          lines: invoice.lines,
          taxBps: invoice.taxBps,
          payments: invoice.payments,
          paymentId: payment.id,
          currencyLabel: currency,
        });
        const receiptWhatsappUrl = copy
          ? whatsappReceiptUrl({
              phone: invoice.customer.phone,
              customerName: invoice.customer.name,
              invoiceNumber: invoice.number,
              paidMinor: copy.paidAmount,
              totalMinor: copy.invoiceTotal,
              stillToPayMinor: copy.stillToPay,
              currency,
              summary: copy.summary,
            })
          : null;
        return {
          id: payment.id,
          date: payment.date,
          amount: payment.amount,
          isPartial: Boolean(copy?.isPartial),
          receiptWhatsappUrl,
        };
      }),
    };
  });

  return (
    <InvoicesBoard
      openInvoices={openInvoiceItems}
      customers={customers.map((c) => ({ id: c.id, name: c.name }))}
      businesses={businesses.map((b) => ({ id: b.id, name: b.name }))}
      categories={billableCategories.map((c) => ({
        id: c.id,
        name: c.name,
        defaultPrice: c.defaultPrice,
      }))}
      moneyPlaces={moneyPlaces.map((p) => ({
        id: p.id,
        name: p.name,
        balance: p.balance,
        memberId: p.memberId,
      }))}
      defaultPlaceId={defaultPlaceId}
      currency={currency}
      initialCustomerId={renewal?.customerId ?? params.invoiceCustomer}
      initialBusinessId={renewal?.businessId ?? undefined}
      initialDueDate={renewal?.nextDate}
      initialNotes={renewal?.notes}
      initialRecurrence={renewal ? "YEARLY" : undefined}
      renewalId={renewal?.id}
      initialLines={builderInitialLines}
      autoOpenCreate={Boolean(renewal || params.invoiceCustomer || params.serviceId)}
    />
  );
}
