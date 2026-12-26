import type { Books, ConnectorKind, RemoteSession } from "./books.js";
import {
  homeFromSnapshot,
  loadConnectorActivity,
  loadConnectorHome,
  loadConnectorIncome,
  loadConnectorSpending,
} from "./books.js";
import type { HomeView } from "./home.js";
import type { IncomeReportRow, SpendingReportRow } from "./reports.js";
import type { SqlExecutor, SqlValue } from "./sqlite.js";
import type { HouseholdSnapshot, HouseholdStore } from "./types.js";

export type BooksActionResult = { ok: true; message?: string } | { ok: false; error: string };

export type BooksWithActions = Books & {
  runAction(action: string, payload?: string): Promise<BooksActionResult>;
  refreshHome(): Promise<HomeView>;
};

async function postAction(session: RemoteSession, action: string, payload?: string): Promise<BooksActionResult> {
  let response: Response;
  try {
    response = await fetch(`${session.origin}/api/app/action`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, payload: payload ?? null }),
    });
  } catch {
    return { ok: false, error: "Could not reach the online books. Try again when you are online." };
  }
  const body = (await response.json().catch(() => null)) as BooksActionResult | { error?: string } | null;
  if (!response.ok) {
    return { ok: false, error: (body && "error" in body && body.error) || "That action could not run." };
  }
  if (body && "ok" in body) return body as BooksActionResult;
  return { ok: true };
}

export function createApiBooks(session: RemoteSession): BooksWithActions {
  let cached: HomeView | null = null;
  return {
    kind: session.kind === "tenant" ? "tenant" : "family",
    async home() {
      cached = await loadConnectorHome(session);
      return cached;
    },
    async refreshHome() {
      cached = await loadConnectorHome(session);
      return cached;
    },
    async runAction(action, payload) {
      const result = await postAction(session, action, payload);
      if (result.ok) cached = null;
      return result;
    },
    activity(query) {
      return loadConnectorActivity(session, query);
    },
    spending() {
      return loadConnectorSpending(session);
    },
    income() {
      return loadConnectorIncome(session);
    },
  };
}

export function createSqliteBooks(store: HouseholdStore, save: () => Promise<void>): BooksWithActions {
  const kind: ConnectorKind = "sqlite";
  return {
    kind,
    async home() {
      const snapshot = await store.readSnapshot();
      if (!snapshot) throw new Error("Create a household on this phone first.");
      return homeFromSnapshot(snapshot);
    },
    async refreshHome() {
      return this.home();
    },
    async activity(query) {
      const db = sqlWriter(store);
      if (!db) {
        const view = await this.home();
        return filterActivity(view.activity, query);
      }
      const snapshot = await store.readSnapshot();
      if (!snapshot) throw new Error("Create a household on this phone first.");
      return readSqliteActivity(db, snapshot.household.id, query);
    },
    async spending() {
      const db = sqlWriter(store);
      const snapshot = await store.readSnapshot();
      if (!snapshot) throw new Error("Create a household on this phone first.");
      if (!db) return [];
      return readSqliteSpending(db, snapshot.household.id);
    },
    async income() {
      const db = sqlWriter(store);
      const snapshot = await store.readSnapshot();
      if (!snapshot) throw new Error("Create a household on this phone first.");
      if (!db) return [];
      return readSqliteIncome(db, snapshot.household.id);
    },
    async runAction(action, payload) {
      if (action === "sign-out" || action === "lock") {
        return { ok: true };
      }
      if (action === "add-expense" || action === "add-income") {
        const snapshot = await store.readSnapshot();
        if (!snapshot) return { ok: false, error: "Create a household on this phone first." };
        const db = sqlWriter(store);
        if (!db) {
          return {
            ok: false,
            error: "This on-phone store cannot save expenses or income. It does not expose SQL writes (run and all).",
          };
        }
        const fields = parseFields(payload);
        try {
          const result = action === "add-expense" ? await saveExpense(db, snapshot, fields) : await saveIncome(db, snapshot, fields);
          if (result.ok) await save();
          return result;
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : "Could not save." };
        }
      }
      const local = canonicalAction(action);
      if (local) {
        const snapshot = await store.readSnapshot();
        if (!snapshot) return { ok: false, error: "Create a household on this phone first." };
        const db = sqlWriter(store);
        if (!db) {
          return {
            ok: false,
            error: "This on-phone store cannot save that change. It does not expose SQL writes (run and all).",
          };
        }
        try {
          const result = await applySqliteAction(db, snapshot, local, parseFields(payload));
          if (result.ok) await save();
          return result;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not save.";
          if (/unique/i.test(message)) return { ok: false, error: "That name is already in use." };
          return { ok: false, error: message };
        }
      }
      const unimplemented = UNIMPLEMENTED[action];
      if (unimplemented) return { ok: false, error: unimplemented };
      return {
        ok: false,
        error: `“${action}” is not available in the on-phone books yet. Connect to a site or use a later build.`,
      };
    },
  };
}

const UNIMPLEMENTED: Record<string, string> = {
  "add-transfer": "Transfers are not available in the on-phone books yet.",
  "add-borrow": "Borrowing is not available in the on-phone books yet.",
  "add-repay": "Paying a debt back is not available in the on-phone books yet.",
};

function sqlWriter(store: HouseholdStore): SqlExecutor | null {
  const candidate = store as HouseholdStore & Partial<SqlExecutor>;
  if (typeof candidate.run !== "function" || typeof candidate.all !== "function") return null;
  return candidate as SqlExecutor;
}

function parseFields(payload?: string): Record<string, string> {
  if (!payload) return {};
  try {
    const parsed = JSON.parse(payload) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { id: payload };
    const fields: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") fields[key] = value;
      else if (typeof value === "number" || typeof value === "boolean") fields[key] = String(value);
    }
    return fields;
  } catch {
    return { id: payload };
  }
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function toMinorUnits(raw: string | undefined): number | null {
  const text = (raw ?? "").replace(/,/g, "").trim();
  if (!text) return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number <= 0) return null;
  const minor = Math.round(number * 100);
  return minor > 0 ? minor : null;
}

function readDate(raw: string | undefined): string | null {
  const date = (raw ?? "").trim() || todayIso();
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

function readReceipt(raw: string | undefined): { path: string | null; mime: string | null } | { error: string } {
  const value = (raw ?? "").trim();
  if (!value) return { path: null, mime: null };
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,/i.exec(value);
  if (!match || value.length <= match[0].length) return { error: "Receipt must be a JPEG, PNG, or WebP image." };
  if (value.length > 12_000_000) return { error: "Receipt image is too large (max 8MB)." };
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  return { path: value, mime };
}

async function resolvePlace(
  db: SqlExecutor,
  snapshot: HouseholdSnapshot,
  requested: string | undefined,
): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const placeId = requested?.trim() || snapshot.ownPlace?.id || "";
  if (!placeId) return { ok: true, id: null };
  const rows = await db.all<{ id: string }>("SELECT id FROM MoneyPlace WHERE id = ? AND householdId = ? LIMIT 1", [
    placeId,
    snapshot.household.id,
  ]);
  if (!rows[0]) return { ok: false, error: "That account was not found." };
  return { ok: true, id: rows[0].id };
}

async function requireMember(db: SqlExecutor, snapshot: HouseholdSnapshot): Promise<string | BooksActionResult> {
  const rows = await db.all<{ id: string }>("SELECT id FROM Member WHERE id = ? AND householdId = ? LIMIT 1", [
    snapshot.owner.memberId,
    snapshot.household.id,
  ]);
  if (!rows[0]) return { ok: false, error: "The household member was not found." };
  return rows[0].id;
}

async function writeRow(db: SqlExecutor, sql: string, params: SqlValue[]): Promise<void> {
  if (typeof db.transaction === "function") {
    await db.transaction(async () => {
      await db.run(sql, params);
    });
    return;
  }
  await db.run(sql, params);
}

async function saveExpense(
  db: SqlExecutor,
  snapshot: HouseholdSnapshot,
  fields: Record<string, string>,
): Promise<BooksActionResult> {
  const amount = toMinorUnits(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const date = readDate(fields.date);
  if (!date) return { ok: false, error: "Use a date like YYYY-MM-DD." };
  const description = (fields.description ?? "").trim();
  if (description.length > 200) return { ok: false, error: "Description is too long." };
  const funding = (fields.funding ?? "OWN").trim().toUpperCase() || "OWN";
  if (funding !== "OWN") {
    return { ok: false, error: "This phone can save own-money expenses. Card and borrowed expenses are not available yet." };
  }
  const categoryId = (fields.categoryId ?? "").trim();
  if (!categoryId) return { ok: false, error: "Pick a category." };
  const categories = await db.all<{ id: string }>("SELECT id FROM Category WHERE id = ? AND householdId = ? LIMIT 1", [
    categoryId,
    snapshot.household.id,
  ]);
  if (!categories[0]) return { ok: false, error: "That category was not found." };
  const place = await resolvePlace(db, snapshot, fields.moneyPlaceId);
  if (!place.ok) return place;
  const receipt = readReceipt(fields.receiptDataUrl);
  if ("error" in receipt) return { ok: false, error: receipt.error };
  const memberId = await requireMember(db, snapshot);
  if (typeof memberId !== "string") return memberId;
  const createdAt = new Date().toISOString();
  const id = crypto.randomUUID();
  await writeRow(
    db,
    `INSERT INTO Expense (
      id, householdId, memberId, moneyPlaceId, categoryId, businessId,
      amount, date, description, funding,
      creditCardId, cardCycleId, loanPaymentId, debtId, billPaymentId,
      isCardPayoff, receiptPath, receiptMime, placeBalanceAfter, householdCashAfter,
      createdAt, updatedAt
    ) VALUES (
      ?, ?, ?, ?, ?, NULL,
      ?, ?, ?, 'OWN',
      NULL, NULL, NULL, NULL, NULL,
      0, ?, ?, NULL, NULL,
      ?, ?
    )`,
    [id, snapshot.household.id, memberId, place.id, categoryId, amount, date, description, receipt.path, receipt.mime, createdAt, createdAt],
  );
  return { ok: true, message: "Expense saved." };
}

async function saveIncome(
  db: SqlExecutor,
  snapshot: HouseholdSnapshot,
  fields: Record<string, string>,
): Promise<BooksActionResult> {
  const amount = toMinorUnits(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const date = readDate(fields.date);
  if (!date) return { ok: false, error: "Use a date like YYYY-MM-DD." };
  const description = (fields.description ?? "").trim();
  if (description.length > 200) return { ok: false, error: "Description is too long." };
  const kind = (fields.kind ?? "SALARY").trim().toUpperCase() || "SALARY";
  if (kind !== "SALARY" && kind !== "FREELANCE" && kind !== "OTHER") {
    return { ok: false, error: "Pick salary, freelance, or other." };
  }
  const place = await resolvePlace(db, snapshot, fields.moneyPlaceId);
  if (!place.ok) return place;
  const memberId = await requireMember(db, snapshot);
  if (typeof memberId !== "string") return memberId;
  const createdAt = new Date().toISOString();
  const id = crypto.randomUUID();
  await writeRow(
    db,
    `INSERT INTO Income (
      id, householdId, memberId, moneyPlaceId, kind, amount, date, description,
      customerId, invoiceId, placeBalanceAfter, householdCashAfter, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, ?)`,
    [id, snapshot.household.id, memberId, place.id, kind, amount, date, description, createdAt, createdAt],
  );
  return { ok: true, message: "Income saved." };
}

const SQLITE_ACTIONS: Record<string, string> = {
  "add-bill": "create-bill",
  "create-bill": "create-bill",
  "add-loan": "create-loan",
  "create-loan": "create-loan",
  "add-card": "create-card",
  "create-card": "create-card",
  "add-forecast": "create-forecast",
  "create-forecast": "create-forecast",
  "add-business": "create-business",
  "create-business": "create-business",
  "add-category": "create-category",
  "create-category": "create-category",
  "add-customer": "create-customer",
  "create-customer": "create-customer",
  "add-price": "create-price",
  "create-price": "create-price",
  "save-profile": "update-profile",
  "update-profile": "update-profile",
  "save-household": "update-household",
  "update-household": "update-household",
  "move-money": "create-transfer",
  "create-transfer": "create-transfer",
  "add-account": "create-account",
  "create-account": "create-account",
  "add-savings": "create-savings",
  "create-savings": "create-savings",
  "void-invoice": "void-invoice",
};

function canonicalAction(action: string): string | null {
  return SQLITE_ACTIONS[action] ?? null;
}

function filterActivity(rows: HomeView["activity"], query?: string): HomeView["activity"] {
  const needle = query?.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => `${row.label} ${row.detail}`.toLowerCase().includes(needle));
}

function activityStamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function readSqliteActivity(db: SqlExecutor, householdId: string, query?: string): Promise<HomeView["activity"]> {
  const incomes = await db.all<{
    id: string;
    kind: string;
    amount: number | string;
    date: string;
    description: string;
    createdAt: string;
    placeName: string | null;
    customerName: string | null;
  }>(
    `SELECT Income.id as id, Income.kind as kind, Income.amount as amount, Income.date as date,
            Income.description as description, Income.createdAt as createdAt,
            MoneyPlace.name as placeName, Customer.name as customerName
     FROM Income
     LEFT JOIN MoneyPlace ON MoneyPlace.id = Income.moneyPlaceId
     LEFT JOIN Customer ON Customer.id = Income.customerId
     WHERE Income.householdId = ?
     ORDER BY Income.createdAt DESC
     LIMIT 100`,
    [householdId],
  );
  const expenses = await db.all<{
    id: string;
    amount: number | string;
    date: string;
    description: string;
    createdAt: string;
    categoryName: string;
    placeName: string | null;
  }>(
    `SELECT Expense.id as id, Expense.amount as amount, Expense.date as date,
            Expense.description as description, Expense.createdAt as createdAt,
            Category.name as categoryName, MoneyPlace.name as placeName
     FROM Expense
     JOIN Category ON Category.id = Expense.categoryId
     LEFT JOIN MoneyPlace ON MoneyPlace.id = Expense.moneyPlaceId
     WHERE Expense.householdId = ?
     ORDER BY Expense.createdAt DESC
     LIMIT 100`,
    [householdId],
  );
  const rows = [
    ...incomes.map((row) => {
      const customer = String(row.customerName ?? "").trim();
      const description = String(row.description ?? "").trim();
      const kind = String(row.kind ?? "").toLowerCase();
      return {
        id: String(row.id),
        createdAt: activityStamp(String(row.createdAt ?? "")),
        label: customer && description ? `${customer} · ${description}` : customer || description || kind,
        detail: [row.date, row.placeName].filter(Boolean).join(" · "),
        amount: Number(row.amount) || 0,
        positive: true as const,
      };
    }),
    ...expenses.map((row) => ({
      id: String(row.id),
      createdAt: activityStamp(String(row.createdAt ?? "")),
      label: String(row.description ?? "").trim() || String(row.categoryName ?? ""),
      detail: [row.date, row.placeName].filter(Boolean).join(" · "),
      amount: Number(row.amount) || 0,
      positive: false as const,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100)
    .map((row) => ({ id: row.id, label: row.label, detail: row.detail, amount: row.amount, positive: row.positive }));
  return filterActivity(rows, query);
}

async function readSqliteSpending(db: SqlExecutor, householdId: string): Promise<SpendingReportRow[]> {
  const expenses = await db.all<{
    amount: number | string;
    date: string;
    categoryId: string;
    categoryName: string;
    excludeFromSpending: number | string | null;
    isCardPayoff: number | string | null;
  }>(
    `SELECT Expense.amount as amount, Expense.date as date, Expense.categoryId as categoryId,
            Category.name as categoryName, Category.excludeFromSpending as excludeFromSpending,
            Expense.isCardPayoff as isCardPayoff
     FROM Expense
     JOIN Category ON Category.id = Expense.categoryId
     WHERE Expense.householdId = ?
     ORDER BY Expense.date ASC`,
    [householdId],
  );
  return expenses.map((row) => ({
    amount: Number(row.amount) || 0,
    date: String(row.date ?? ""),
    categoryId: String(row.categoryId ?? ""),
    categoryName: String(row.categoryName ?? ""),
    excludeFromSpending: Number(row.excludeFromSpending) === 1,
    isCardPayoff: Number(row.isCardPayoff) === 1,
  }));
}

async function readSqliteIncome(db: SqlExecutor, householdId: string): Promise<IncomeReportRow[]> {
  const incomes = await db.all<{
    amount: number | string;
    date: string;
    kind: string;
  }>(
    `SELECT amount, date, kind
     FROM Income
     WHERE householdId = ?
     ORDER BY date ASC`,
    [householdId],
  );
  return incomes.map((row) => ({
    amount: Number(row.amount) || 0,
    date: String(row.date ?? ""),
    kind: String(row.kind ?? ""),
  }));
}

function requiredText(raw: string | undefined, noun: string, max: number): { ok: true; value: string } | { ok: false; error: string } {
  const value = (raw ?? "").trim();
  if (!value) return { ok: false, error: `Enter a ${noun}.` };
  if (value.length > max) return { ok: false, error: `That ${noun} is too long.` };
  return { ok: true, value };
}

function readMonth(raw: string | undefined): string | null {
  const month = (raw ?? "").trim();
  return /^\d{4}-\d{2}$/.test(month) ? month : null;
}

function readDay(raw: string | undefined): number | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const day = Number(text);
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  return day;
}

function readOpening(raw: string | undefined): number | null {
  const text = (raw ?? "").replace(/,/g, "").trim();
  if (!text) return 0;
  const number = Number(text);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.round(number * 100);
}

async function applySqliteAction(
  db: SqlExecutor,
  snapshot: HouseholdSnapshot,
  action: string,
  fields: Record<string, string>,
): Promise<BooksActionResult> {
  switch (action) {
    case "create-bill":
      return insertBill(db, snapshot, fields);
    case "create-loan":
      return insertLoan(db, snapshot, fields);
    case "create-card":
      return insertCard(db, snapshot, fields);
    case "create-forecast":
      return insertForecast(db, snapshot, fields);
    case "create-business":
      return insertBusiness(db, snapshot, fields);
    case "create-category":
      return insertCategory(db, snapshot, fields);
    case "create-customer":
      return insertCustomer(db, snapshot, fields);
    case "create-price":
      return insertPrice(db, snapshot, fields);
    case "update-profile":
      return updateLocalProfile(db, snapshot, fields);
    case "update-household":
      return updateLocalHousehold(db, snapshot, fields);
    case "create-transfer":
      return insertTransfer(db, snapshot, fields);
    case "create-account":
      return insertAccount(db, snapshot, fields);
    case "create-savings":
      return insertSavings(db, snapshot, fields);
    case "void-invoice":
      return voidLocalInvoice(db, snapshot, fields.id);
    default:
      return { ok: false, error: `“${action}” is not available in the on-phone books yet.` };
  }
}

async function insertBill(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const amount = toMinorUnits(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const dueDay = readDay(fields.dueDay);
  if (dueDay == null) return { ok: false, error: "Use a due day from 1 to 31." };
  const endMonth = (fields.endMonth ?? "").trim();
  if (endMonth && !readMonth(endMonth)) return { ok: false, error: "Use an end month like YYYY-MM." };
  const categoryId = (fields.categoryId ?? "").trim();
  if (categoryId) {
    const categories = await db.all<{ id: string }>("SELECT id FROM Category WHERE id = ? AND householdId = ? LIMIT 1", [
      categoryId,
      snapshot.household.id,
    ]);
    if (!categories[0]) return { ok: false, error: "That category was not found." };
  }
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO Bill (id, householdId, name, amount, dueDay, categoryId, endMonth, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, amount, dueDay, categoryId || null, endMonth || null, stamp, stamp],
  );
  return { ok: true, message: "Bill saved." };
}

async function insertLoan(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const monthlyAmount = toMinorUnits(fields.monthlyAmount || fields.amount);
  if (monthlyAmount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const startMonth = readMonth(fields.startMonth);
  const endMonth = readMonth(fields.endMonth);
  if (!startMonth || !endMonth) return { ok: false, error: "Use months like YYYY-MM." };
  if (endMonth < startMonth) return { ok: false, error: "End month is before the start month." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO Loan (id, householdId, name, monthlyAmount, startMonth, endMonth, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, monthlyAmount, startMonth, endMonth, stamp, stamp],
  );
  return { ok: true, message: "Loan saved." };
}

async function insertCard(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const payoffDay = readDay(fields.payoffDay);
  if (payoffDay == null) return { ok: false, error: "Use a payoff day from 1 to 31." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO CreditCard (id, householdId, name, payoffDay, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, payoffDay, stamp, stamp],
  );
  return { ok: true, message: "Card saved." };
}

async function insertForecast(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const amount = toMinorUnits(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const month = readMonth(fields.month);
  if (!month) return { ok: false, error: "Use a month like YYYY-MM." };
  const savingsAccountId = (fields.savingsAccountId ?? "").trim();
  if (savingsAccountId) {
    const accounts = await db.all<{ id: string }>("SELECT id FROM SavingsAccount WHERE id = ? AND householdId = ? LIMIT 1", [
      savingsAccountId,
      snapshot.household.id,
    ]);
    if (!accounts[0]) return { ok: false, error: "That savings account was not found." };
  }
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO Forecast (id, householdId, name, amount, month, savingsAccountId, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, amount, month, savingsAccountId || null, stamp, stamp],
  );
  return { ok: true, message: "Forecast saved." };
}

async function insertBusiness(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const stamp = new Date().toISOString();
  await writeRow(db, `INSERT INTO Business (id, householdId, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`, [
    crypto.randomUUID(),
    snapshot.household.id,
    name.value,
    stamp,
    stamp,
  ]);
  return { ok: true, message: "Business saved." };
}

async function insertCategory(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "FAMILY").trim().toUpperCase();
  if (kind !== "FAMILY" && kind !== "BUSINESS") return { ok: false, error: "Pick family or business." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO Category (id, householdId, name, kind, requiresBusiness, excludeFromSpending, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, kind, kind === "BUSINESS" ? 1 : 0, stamp, stamp],
  );
  return { ok: true, message: "Category saved." };
}

async function insertCustomer(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 120);
  if (!name.ok) return name;
  const phone = (fields.phone ?? "").trim();
  const email = (fields.email ?? "").trim();
  const note = (fields.note ?? "").trim();
  if (phone.length > 40) return { ok: false, error: "That phone is too long." };
  if (email.length > 320) return { ok: false, error: "That email is too long." };
  if (note.length > 500) return { ok: false, error: "That note is too long." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO Customer (id, householdId, name, phone, email, note, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, phone, email, note, stamp, stamp],
  );
  return { ok: true, message: "Customer saved." };
}

async function insertPrice(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const defaultPrice = toMinorUnits(fields.defaultPrice || fields.amount);
  if (defaultPrice == null) return { ok: false, error: "Enter an amount greater than zero." };
  const stamp = new Date().toISOString();
  const existing = await db.all<{ id: string }>("SELECT id FROM BillableCategory WHERE householdId = ? AND name = ? LIMIT 1", [
    snapshot.household.id,
    name.value,
  ]);
  if (existing[0]) {
    await writeRow(db, "UPDATE BillableCategory SET defaultPrice = ?, updatedAt = ? WHERE id = ?", [defaultPrice, stamp, existing[0].id]);
  } else {
    await writeRow(
      db,
      `INSERT INTO BillableCategory (id, householdId, name, defaultPrice, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), snapshot.household.id, name.value, defaultPrice, stamp, stamp],
    );
  }
  return { ok: true, message: "Price saved." };
}

async function updateLocalProfile(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const displayName = (fields.displayName || fields.name || "").trim();
  if (!displayName) return { ok: false, error: "Enter a name." };
  if (displayName.length > 80) return { ok: false, error: "That name is too long." };
  const stamp = new Date().toISOString();
  await writeRow(db, "UPDATE Member SET displayName = ?, updatedAt = ? WHERE id = ? AND householdId = ?", [
    displayName,
    stamp,
    snapshot.owner.memberId,
    snapshot.household.id,
  ]);
  await writeRow(db, "UPDATE User SET name = ?, updatedAt = ? WHERE id = ?", [displayName, stamp, snapshot.owner.userId]);
  const email = (fields.email ?? "").trim().toLowerCase();
  if (email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email." };
    const taken = await db.all<{ id: string }>("SELECT id FROM User WHERE email = ? AND id <> ? LIMIT 1", [email, snapshot.owner.userId]);
    if (taken[0]) return { ok: false, error: "That email address is already in use." };
    await writeRow(db, "UPDATE User SET email = ?, updatedAt = ? WHERE id = ?", [email, stamp, snapshot.owner.userId]);
  }
  return { ok: true, message: "Profile saved." };
}

async function updateLocalHousehold(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = (fields.householdName || fields.name || "").trim();
  if (!name) return { ok: false, error: "Enter a household name." };
  if (name.length > 80) return { ok: false, error: "That name is too long." };
  const stamp = new Date().toISOString();
  const currency = (fields.currency ?? "").trim().toUpperCase();
  if (currency) {
    if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Use a 3-letter currency code." };
    await writeRow(db, "UPDATE Household SET name = ?, currency = ?, booksCurrency = ?, updatedAt = ? WHERE id = ?", [
      name,
      currency,
      currency,
      stamp,
      snapshot.household.id,
    ]);
  } else {
    await writeRow(db, "UPDATE Household SET name = ?, updatedAt = ? WHERE id = ?", [name, stamp, snapshot.household.id]);
  }
  return { ok: true, message: "Household saved." };
}

async function insertTransfer(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const fromPlaceId = (fields.from || fields.fromPlaceId || "").trim();
  const toPlaceId = (fields.to || fields.toPlaceId || "").trim();
  if (!fromPlaceId || !toPlaceId || fromPlaceId === toPlaceId) return { ok: false, error: "Pick two different accounts." };
  const amount = toMinorUnits(fields.amount);
  if (amount == null) return { ok: false, error: "Enter an amount greater than zero." };
  const date = readDate(fields.date);
  if (!date) return { ok: false, error: "Use a date like YYYY-MM-DD." };
  const places = await db.all<{ id: string }>(
    "SELECT id FROM MoneyPlace WHERE householdId = ? AND archivedAt IS NULL AND id IN (?, ?)",
    [snapshot.household.id, fromPlaceId, toPlaceId],
  );
  if (places.length < 2) return { ok: false, error: "That account was not found." };
  const memberId = await requireMember(db, snapshot);
  if (typeof memberId !== "string") return memberId;
  const note = (fields.note ?? fields.description ?? "").trim();
  if (note.length > 200) return { ok: false, error: "Note is too long." };
  await writeRow(
    db,
    `INSERT INTO MoneyTransfer (id, householdId, memberId, fromPlaceId, toPlaceId, amount, date, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, memberId, fromPlaceId, toPlaceId, amount, date, note, new Date().toISOString()],
  );
  return { ok: true, message: "Transfer saved." };
}

async function insertAccount(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "OTHER").trim().toUpperCase();
  if (!["BANK", "WALLET", "CASH", "PERSON", "OTHER"].includes(kind)) return { ok: false, error: "Pick an account type." };
  const note = (fields.note ?? "").trim();
  if (note.length > 200) return { ok: false, error: "Note is too long." };
  const openingBalance = readOpening(fields.openingBalance);
  if (openingBalance == null) return { ok: false, error: "Enter an opening balance of zero or more." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO MoneyPlace (id, householdId, memberId, name, kind, note, openingBalance, createdAt, updatedAt)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, kind, note, openingBalance, stamp, stamp],
  );
  return { ok: true, message: "Account saved." };
}

async function insertSavings(db: SqlExecutor, snapshot: HouseholdSnapshot, fields: Record<string, string>): Promise<BooksActionResult> {
  const name = requiredText(fields.name, "name", 80);
  if (!name.ok) return name;
  const kind = (fields.kind || "CASH").trim().toUpperCase();
  if (!["PENSION", "GOLD", "SILVER", "CASH"].includes(kind)) return { ok: false, error: "Pick a savings type." };
  const currency = (fields.currency || snapshot.household.booksCurrency || "USD").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Use a 3-letter currency code." };
  const stamp = new Date().toISOString();
  await writeRow(
    db,
    `INSERT INTO SavingsAccount (id, householdId, name, kind, currency, quantityMg, unitPricePerGram, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [crypto.randomUUID(), snapshot.household.id, name.value, kind, currency, stamp, stamp],
  );
  return { ok: true, message: "Savings saved." };
}

async function voidLocalInvoice(db: SqlExecutor, snapshot: HouseholdSnapshot, invoiceId: string | undefined): Promise<BooksActionResult> {
  const id = (invoiceId ?? "").trim();
  if (!id) return { ok: false, error: "Missing invoice." };
  const invoices = await db.all<{ id: string; status: string }>(
    "SELECT id, status FROM Invoice WHERE id = ? AND householdId = ? LIMIT 1",
    [id, snapshot.household.id],
  );
  const invoice = invoices[0];
  if (!invoice) return { ok: false, error: "Invoice not found." };
  if (invoice.status === "VOID") return { ok: true, message: "Already void." };
  const payments = await db.all<{ count: number | string }>("SELECT COUNT(*) as count FROM InvoicePayment WHERE invoiceId = ?", [invoice.id]);
  if (Number(payments[0]?.count ?? 0) > 0) return { ok: false, error: "This invoice already has a payment." };
  await writeRow(db, "UPDATE Invoice SET status = 'VOID', updatedAt = ? WHERE id = ?", [new Date().toISOString(), invoice.id]);
  return { ok: true, message: "Invoice voided." };
}
