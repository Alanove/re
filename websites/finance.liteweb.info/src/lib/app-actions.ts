import { z } from "zod";
import { sha256Hex } from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";
import { lineAmountsFromFields, payslipTarget, recordPayslipReceived } from "@/lib/payslip-record";
import { isAdultRole, type Role } from "@/lib/roles";

export type AppActionResult = { ok: true; message?: string } | { ok: false; error: string };

export type AppDeviceContext = {
  tenantId: string;
  householdId: string;
  userId: string;
  memberId: string;
  displayName: string;
  role: Role;
};

const bodySchema = z.object({
  action: z.string().trim().min(1).max(80),
  payload: z.string().nullable().optional(),
});

export function parseAppActionBody(raw: unknown) {
  return bodySchema.safeParse(raw);
}

export async function deviceContextForToken(token: string): Promise<AppDeviceContext | null> {
  const tokenHash = await sha256Hex(token);
  const device = await prisma.appDevice.findUnique({ where: { tokenHash } });
  if (!device || device.revokedAt) return null;
  const member = await prisma.member.findFirst({
    where: { householdId: device.householdId, userId: device.userId },
  });
  if (!member) return null;
  const household = await prisma.household.findUnique({ where: { id: device.householdId } });
  if (!household) return null;
  await prisma.appDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } });
  const role: Role = member.role === "CHILD" || member.role === "ADULT" ? member.role : "OWNER";
  return {
    tenantId: household.tenantId,
    householdId: device.householdId,
    userId: device.userId,
    memberId: member.id,
    displayName: member.displayName,
    role,
  };
}

function parseFields(payload?: string | null): Record<string, string> {
  if (!payload) return {};
  try {
    const parsed = JSON.parse(payload) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
        else if (typeof value === "number" || typeof value === "boolean") out[key] = String(value);
      }
      return out;
    }
  } catch {
    /* plain id */
  }
  return { id: payload };
}

const UI_ONLY = new Set([
  "filter-activity",
  "activity-range",
  "load-activity",
  "report-range",
  "open-invoices",
  "add",
  "new-invoice",
  "change-password",
  "edit-money-settings",
  "edit-invoice-settings",
  "connect-app",
  "whatsapp-renewal",
]);

const ACTION_ALIASES: Record<string, string> = {
  "add-bill": "create-bill",
  "add-loan": "create-loan",
  "add-card": "create-card",
  "add-forecast": "create-forecast",
  "add-business": "create-business",
  "add-category": "create-category",
  "add-customer": "create-customer",
  "add-price": "create-price",
  "save-profile": "update-profile",
  "save-household": "update-household",
  "move-money": "create-transfer",
  "add-account": "create-account",
  "add-savings": "create-savings",
};

export async function runAppAction(
  ctx: AppDeviceContext,
  action: string,
  payload?: string | null
): Promise<AppActionResult> {
  if (UI_ONLY.has(action)) {
    return { ok: true, message: "Open that form on the screen." };
  }
  if (!isAdultRole(ctx.role) && action !== "add-expense" && action !== "save-profile" && action !== "update-profile") {
    return { ok: false, error: "Only adults can change the household books." };
  }

  const fields = parseFields(payload);
  const id = fields.id || payload || "";

  if (action === "mark-payslip" || (action === "record-payslip" && id.startsWith("payslip-"))) {
    const target = payslipTarget(fields, id);
    if (!target) return { ok: false, error: "Choose the month this salary covers." };
    const result = await recordPayslipReceived({
      tenantId: ctx.tenantId,
      householdId: ctx.householdId,
      memberId: ctx.memberId,
      templateId: target.templateId,
      month: target.month,
      lineAmounts: lineAmountsFromFields(fields),
      moneyPlaceId: fields.moneyPlaceId,
    });
    if (!result.ok) return result;
    return { ok: true, message: "Salary marked received." };
  }

  if (action === "pay-bill" || (id.startsWith("bill-") && (action === "settle" || action === "pay"))) {
    const parts = id.replace(/^bill-/, "").split("-");
    const billId = parts.slice(0, -1).join("-") || fields.billId;
    const month = parts.at(-1) || fields.month;
    if (!billId || !month) return { ok: false, error: "Missing bill." };
    return settleBill(ctx, billId, month, fields.moneyPlaceId);
  }

  if (action === "pay-loan" || id.startsWith("loan-")) {
    const parts = id.replace(/^loan-/, "").split("-");
    const loanId = parts.slice(0, -1).join("-") || fields.loanId;
    const month = parts.at(-1) || fields.month;
    if (!loanId || !month) return { ok: false, error: "Missing loan." };
    return settleLoan(ctx, loanId, month, fields.moneyPlaceId);
  }

  if (action === "pay-card" || id.startsWith("card-")) {
    const cardId = id.replace(/^card-/, "") || fields.cardId || fields.cycleId;
    if (!cardId) return { ok: false, error: "Missing card." };
    return settleCard(ctx, cardId, fields.moneyPlaceId);
  }

  if (action === "settle-invoice") {
    if (!id) return { ok: false, error: "Missing invoice." };
    return {
      ok: false,
      error: "Send amount and moneyPlaceId in the payload to settle this invoice from the app.",
    };
  }

  if (action === "settle-debt") {
    if (!id) return { ok: false, error: "Missing debt." };
    return {
      ok: false,
      error: "Send amount and moneyPlaceId in the payload to settle this debt from the app.",
    };
  }

  if (action === "export-activity") {
    return { ok: true, message: "Export is available from the Activity screen on the site." };
  }

  if (action === "sign-out") {
    return { ok: true };
  }

  if (action === "add-expense") {
    return addExpense(ctx, fields);
  }
  if (action === "add-income") {
    return addIncome(ctx, fields);
  }

  const canonical = ACTION_ALIASES[action] ?? action;
  if (canonical === "create-bill") return createBill(ctx, fields);
  if (canonical === "create-loan") return createLoan(ctx, fields);
  if (canonical === "create-category") return createCategory(ctx, fields);
  if (canonical === "create-business") return createBusiness(ctx, fields);
  if (canonical === "create-card") return createCard(ctx, fields);
  if (canonical === "create-forecast") return createForecast(ctx, fields);
  if (canonical === "update-profile") return updateProfile(ctx, fields);
  if (canonical === "update-household") return updateHousehold(ctx, fields);
  if (canonical === "create-customer") return createCustomer(ctx, fields);
  if (canonical === "create-price") return createPrice(ctx, fields);
  if (canonical === "create-transfer") return createTransfer(ctx, fields);
  if (canonical === "create-account") return createAccount(ctx, fields);
  if (canonical === "create-savings") return createSavings(ctx, fields);
  if (canonical === "void-invoice") return voidInvoice(ctx, fields.id || id);

  if (
    canonical.startsWith("create-") ||
    canonical.startsWith("update-") ||
    canonical.startsWith("archive-") ||
    action.startsWith("add-") ||
    action.startsWith("save-")
  ) {
    return {
      ok: false,
      error: `Action “${action}” is recognized. Wire the matching form fields on the next pass for this connector.`,
    };
  }

  return { ok: false, error: `Unknown action “${action}”.` };
}

function parseMoney(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, "").trim();
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

async function addExpense(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const amount = parseMoney(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount." };
  const categoryId = fields.categoryId;
  if (!categoryId) return { ok: false, error: "Pick a category." };
  const category = await prisma.category.findFirst({
    where: { id: categoryId, householdId: ctx.householdId },
  });
  if (!category) return { ok: false, error: "Category not found." };
  const placeId = await defaultPlaceId(ctx, fields.moneyPlaceId || fields.placeId);
  if (!placeId) return { ok: false, error: "Add a money account first." };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(fields.date || "") ? fields.date! : new Date().toISOString().slice(0, 10);
  await prisma.expense.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      memberId: ctx.memberId,
      categoryId: category.id,
      moneyPlaceId: placeId,
      amount,
      date,
      description: fields.description || fields.note || "",
      funding: fields.funding === "CARD" ? "CARD" : "OWN",
      creditCardId: fields.creditCardId || null,
      isCardPayoff: false,
    },
  });
  return { ok: true, message: "Expense saved." };
}

async function addIncome(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const amount = parseMoney(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount." };
  const placeId = await defaultPlaceId(ctx, fields.moneyPlaceId || fields.placeId);
  if (!placeId) return { ok: false, error: "Add a money account first." };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(fields.date || "") ? fields.date! : new Date().toISOString().slice(0, 10);
  await prisma.income.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      memberId: ctx.memberId,
      moneyPlaceId: placeId,
      amount,
      date,
      description: fields.description || fields.note || "",
      kind: fields.kind === "FREELANCE" || fields.kind === "OTHER" ? fields.kind : "OTHER",
    },
  });
  return { ok: true, message: "Income saved." };
}

async function defaultPlaceId(ctx: AppDeviceContext, requested?: string): Promise<string | null> {
  if (requested) {
    const place = await prisma.moneyPlace.findFirst({
      where: { id: requested, householdId: ctx.householdId, archivedAt: null },
    });
    if (place) return place.id;
  }
  const own = await prisma.moneyPlace.findFirst({
    where: { householdId: ctx.householdId, memberId: ctx.memberId, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (own) return own.id;
  const any = await prisma.moneyPlace.findFirst({
    where: { householdId: ctx.householdId, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });
  return any?.id ?? null;
}

async function settleBill(
  ctx: AppDeviceContext,
  billId: string,
  month: string,
  moneyPlaceId?: string
): Promise<AppActionResult> {
  const bill = await prisma.bill.findFirst({
    where: { id: billId, householdId: ctx.householdId, archivedAt: null },
  });
  if (!bill) return { ok: false, error: "Bill not found." };
  const existing = await prisma.billPayment.findFirst({ where: { billId, month } });
  if (existing) return { ok: true, message: "Already paid." };
  const placeId = await defaultPlaceId(ctx, moneyPlaceId);
  if (!placeId) return { ok: false, error: "Add a money account first." };
  const category =
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId, name: "Home" } })) ??
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId } }));
  if (!category) return { ok: false, error: "No expense category found." };
  const amount = Number(bill.amount);
  await prisma.$transaction(async (tx) => {
    const payment = await tx.billPayment.create({
      data: { billId, month, outcome: "CHARGED", tenantId: ctx.tenantId },
    });
    await tx.expense.create({
      data: {
        householdId: ctx.householdId,
        tenantId: ctx.tenantId,
        memberId: ctx.memberId,
        categoryId: category.id,
        moneyPlaceId: placeId,
        amount,
        date: `${month}-01`,
        description: bill.name,
        funding: "OWN",
        billPaymentId: payment.id,
        isCardPayoff: false,
      },
    });
  });
  return { ok: true, message: "Bill marked paid." };
}

async function settleLoan(
  ctx: AppDeviceContext,
  loanId: string,
  month: string,
  moneyPlaceId?: string
): Promise<AppActionResult> {
  const loan = await prisma.loan.findFirst({
    where: { id: loanId, householdId: ctx.householdId, archivedAt: null },
  });
  if (!loan) return { ok: false, error: "Loan not found." };
  const existing = await prisma.loanPayment.findFirst({ where: { loanId, month } });
  if (existing) return { ok: true, message: "Already paid." };
  const placeId = await defaultPlaceId(ctx, moneyPlaceId);
  if (!placeId) return { ok: false, error: "Add a money account first." };
  const category =
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId, name: "Home" } })) ??
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId } }));
  if (!category) return { ok: false, error: "No expense category found." };
  const amount = Number(loan.monthlyAmount);
  await prisma.$transaction(async (tx) => {
    const payment = await tx.loanPayment.create({
      data: { loanId, month, tenantId: ctx.tenantId },
    });
    await tx.expense.create({
      data: {
        householdId: ctx.householdId,
        tenantId: ctx.tenantId,
        memberId: ctx.memberId,
        categoryId: category.id,
        moneyPlaceId: placeId,
        amount,
        date: `${month}-01`,
        description: `${loan.name} installment (${month})`,
        funding: "OWN",
        loanPaymentId: payment.id,
        isCardPayoff: false,
      },
    });
  });
  return { ok: true, message: "Loan installment paid." };
}

async function settleCard(
  ctx: AppDeviceContext,
  cardOrCycleId: string,
  moneyPlaceId?: string
): Promise<AppActionResult> {
  let cycle = await prisma.cardCycle.findFirst({
    where: {
      id: cardOrCycleId,
      settledAt: null,
      creditCard: { householdId: ctx.householdId },
    },
    include: { expenses: { where: { isCardPayoff: false } }, creditCard: true },
  });
  if (!cycle) {
    cycle = await prisma.cardCycle.findFirst({
      where: {
        settledAt: null,
        creditCardId: cardOrCycleId,
        creditCard: { householdId: ctx.householdId },
      },
      include: { expenses: { where: { isCardPayoff: false } }, creditCard: true },
      orderBy: { dueDate: "asc" },
    });
  }
  if (!cycle) return { ok: false, error: "Card cycle not found or already paid." };
  const total = cycle.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  if (total <= 0) return { ok: false, error: "Nothing to pay on this cycle." };
  const placeId = await defaultPlaceId(ctx, moneyPlaceId);
  if (!placeId) return { ok: false, error: "Add a money account first." };
  const category =
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId, name: "Home" } })) ??
    (await prisma.category.findFirst({ where: { householdId: ctx.householdId } }));
  if (!category) return { ok: false, error: "No expense category found." };
  await prisma.$transaction(async (tx) => {
    await tx.cardCycle.update({
      where: { id: cycle!.id },
      data: { settledAt: new Date(), settledAmount: total },
    });
    await tx.expense.create({
      data: {
        householdId: ctx.householdId,
        tenantId: ctx.tenantId,
        memberId: ctx.memberId,
        categoryId: category.id,
        moneyPlaceId: placeId,
        amount: total,
        date: new Date().toISOString().slice(0, 10),
        description: `Card payoff · ${cycle!.creditCard.name}`,
        funding: "OWN",
        isCardPayoff: true,
        cardCycleId: cycle!.id,
      },
    });
  });
  return { ok: true, message: "Card cycle paid." };
}

function isUniqueError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";
}

function requiredName(raw: string | undefined, max: number): { ok: true; name: string } | { ok: false; error: string } {
  const name = (raw ?? "").trim();
  if (!name) return { ok: false, error: "Enter a name." };
  if (name.length > max) return { ok: false, error: "That name is too long." };
  return { ok: true, name };
}

function readMonthValue(raw: string | undefined): string | null {
  const month = (raw ?? "").trim();
  return /^\d{4}-\d{2}$/.test(month) ? month : null;
}

function readDayValue(raw: string | undefined): number | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const day = Number(text);
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  return day;
}

function readIsoDate(raw: string | undefined): string | null {
  const date = (raw ?? "").trim();
  if (!date) return new Date().toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

function parseMoneyOrZero(raw: string | undefined): number | null {
  const cleaned = (raw ?? "").replace(/,/g, "").trim();
  if (!cleaned) return 0;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

async function createBill(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const amount = parseMoney(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount." };
  const dueDay = readDayValue(fields.dueDay);
  if (dueDay == null) return { ok: false, error: "Use a due day from 1 to 31." };
  const endMonth = (fields.endMonth ?? "").trim();
  if (endMonth && !readMonthValue(endMonth)) return { ok: false, error: "Use an end month like YYYY-MM." };
  let categoryId: string | null = null;
  if (fields.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: fields.categoryId, householdId: ctx.householdId },
    });
    if (!category) return { ok: false, error: "Category not found." };
    categoryId = category.id;
  }
  await prisma.bill.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      name: name.name,
      amount,
      dueDay,
      categoryId,
      endMonth: endMonth || null,
    },
  });
  return { ok: true, message: "Bill saved." };
}

async function createLoan(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const monthlyAmount = parseMoney(fields.monthlyAmount || fields.amount);
  if (monthlyAmount == null) return { ok: false, error: "Enter an amount." };
  const startMonth = readMonthValue(fields.startMonth);
  const endMonth = readMonthValue(fields.endMonth);
  if (!startMonth || !endMonth) return { ok: false, error: "Use months like YYYY-MM." };
  if (endMonth < startMonth) return { ok: false, error: "End month is before the start month." };
  await prisma.loan.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      name: name.name,
      monthlyAmount,
      startMonth,
      endMonth,
    },
  });
  return { ok: true, message: "Loan saved." };
}

async function createCategory(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "FAMILY").trim().toUpperCase();
  if (kind !== "FAMILY" && kind !== "BUSINESS") return { ok: false, error: "Pick family or business." };
  try {
    await prisma.category.create({
      data: {
        householdId: ctx.householdId,
        tenantId: ctx.tenantId,
        name: name.name,
        kind,
        requiresBusiness: kind === "BUSINESS",
      },
    });
  } catch (error) {
    if (isUniqueError(error)) return { ok: false, error: "That category already exists." };
    throw error;
  }
  return { ok: true, message: "Category saved." };
}

async function createBusiness(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  await prisma.business.create({
    data: { householdId: ctx.householdId, tenantId: ctx.tenantId, name: name.name },
  });
  return { ok: true, message: "Business saved." };
}

async function createCard(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const payoffDay = readDayValue(fields.payoffDay);
  if (payoffDay == null) return { ok: false, error: "Use a payoff day from 1 to 31." };
  await prisma.creditCard.create({
    data: { householdId: ctx.householdId, tenantId: ctx.tenantId, name: name.name, payoffDay },
  });
  return { ok: true, message: "Card saved." };
}

async function createForecast(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const amount = parseMoney(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount." };
  const month = readMonthValue(fields.month);
  if (!month) return { ok: false, error: "Use a month like YYYY-MM." };
  let savingsAccountId: string | null = null;
  if (fields.savingsAccountId) {
    const account = await prisma.savingsAccount.findFirst({
      where: { id: fields.savingsAccountId, householdId: ctx.householdId },
    });
    if (!account) return { ok: false, error: "Savings account not found." };
    savingsAccountId = account.id;
  }
  await prisma.forecast.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      name: name.name,
      amount,
      month,
      savingsAccountId,
    },
  });
  return { ok: true, message: "Forecast saved." };
}

async function updateProfile(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const displayName = (fields.displayName || fields.name || "").trim();
  if (!displayName || displayName.length > 80) return { ok: false, error: "Enter a name." };
  const email = (fields.email ?? "").trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email." };
  if (email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== ctx.userId) return { ok: false, error: "That email address is already in use." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: ctx.userId },
      data: email ? { name: displayName, email } : { name: displayName },
    });
    await tx.member.update({
      where: { id: ctx.memberId },
      data: { displayName },
    });
  });
  return { ok: true, message: "Profile saved." };
}

async function updateHousehold(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = (fields.householdName || fields.name || "").trim();
  if (!name || name.length > 80) return { ok: false, error: "Enter a household name." };
  const currency = (fields.currency ?? "").trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Use a 3-letter currency code." };
  await prisma.household.update({
    where: { id: ctx.householdId },
    data: currency ? { name, currency, booksCurrency: currency } : { name },
  });
  return { ok: true, message: "Household saved." };
}

async function createCustomer(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 120);
  if (!name.ok) return name;
  const phone = (fields.phone ?? "").trim();
  const email = (fields.email ?? "").trim();
  const note = (fields.note ?? "").trim();
  if (phone.length > 40) return { ok: false, error: "That phone is too long." };
  if (email.length > 320) return { ok: false, error: "That email is too long." };
  if (note.length > 500) return { ok: false, error: "That note is too long." };
  await prisma.customer.create({
    data: { householdId: ctx.householdId, tenantId: ctx.tenantId, name: name.name, phone, email, note },
  });
  return { ok: true, message: "Customer saved." };
}

async function createPrice(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const defaultPrice = parseMoney(fields.defaultPrice || fields.amount);
  if (defaultPrice == null) return { ok: false, error: "Enter an amount." };
  await prisma.billableCategory.upsert({
    where: { householdId_name: { householdId: ctx.householdId, name: name.name } },
    create: { householdId: ctx.householdId, tenantId: ctx.tenantId, name: name.name, defaultPrice },
    update: { defaultPrice },
  });
  return { ok: true, message: "Price saved." };
}

async function createTransfer(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const fromPlaceId = (fields.from || fields.fromPlaceId || "").trim();
  const toPlaceId = (fields.to || fields.toPlaceId || "").trim();
  if (!fromPlaceId || !toPlaceId || fromPlaceId === toPlaceId) {
    return { ok: false, error: "Pick two different accounts." };
  }
  const amount = parseMoney(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount." };
  const date = readIsoDate(fields.date);
  if (!date) return { ok: false, error: "Use a date like YYYY-MM-DD." };
  const places = await prisma.moneyPlace.findMany({
    where: { householdId: ctx.householdId, archivedAt: null, id: { in: [fromPlaceId, toPlaceId] } },
    select: { id: true },
  });
  if (places.length < 2) return { ok: false, error: "Account not found." };
  const note = (fields.note || fields.description || "").trim();
  if (note.length > 200) return { ok: false, error: "Note is too long." };
  await prisma.moneyTransfer.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      memberId: ctx.memberId,
      fromPlaceId,
      toPlaceId,
      amount,
      date,
      note,
    },
  });
  return { ok: true, message: "Transfer saved." };
}

async function createAccount(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "OTHER").trim().toUpperCase();
  if (!["BANK", "WALLET", "CASH", "PERSON", "OTHER"].includes(kind)) {
    return { ok: false, error: "Pick an account type." };
  }
  const note = (fields.note ?? "").trim();
  if (note.length > 200) return { ok: false, error: "Note is too long." };
  const openingBalance = parseMoneyOrZero(fields.openingBalance);
  if (openingBalance == null) return { ok: false, error: "Enter an opening balance of zero or more." };
  await prisma.moneyPlace.create({
    data: {
      householdId: ctx.householdId,
      tenantId: ctx.tenantId,
      name: name.name,
      kind,
      note,
      openingBalance,
    },
  });
  return { ok: true, message: "Account saved." };
}

async function createSavings(ctx: AppDeviceContext, fields: Record<string, string>): Promise<AppActionResult> {
  const name = requiredName(fields.name, 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "CASH").trim().toUpperCase();
  if (!["PENSION", "GOLD", "SILVER", "CASH"].includes(kind)) return { ok: false, error: "Pick a savings type." };
  const household = await prisma.household.findUnique({ where: { id: ctx.householdId } });
  const currency = (fields.currency || household?.booksCurrency || "USD").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Use a 3-letter currency code." };
  await prisma.savingsAccount.create({
    data: { householdId: ctx.householdId, tenantId: ctx.tenantId, name: name.name, kind, currency },
  });
  return { ok: true, message: "Savings saved." };
}

async function voidInvoice(ctx: AppDeviceContext, invoiceId: string): Promise<AppActionResult> {
  const id = invoiceId.trim();
  if (!id) return { ok: false, error: "Missing invoice." };
  const invoice = await prisma.invoice.findFirst({
    where: { id, householdId: ctx.householdId },
    include: { payments: { select: { id: true } } },
  });
  if (!invoice) return { ok: false, error: "Invoice not found." };
  if (invoice.status === "VOID") return { ok: true, message: "Already void." };
  if (invoice.payments.length > 0) return { ok: false, error: "This invoice already has a payment." };
  await prisma.invoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
  return { ok: true, message: "Invoice voided." };
}
