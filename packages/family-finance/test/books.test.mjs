import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import {
  createSqliteBooks,
  decodePairingPayload,
  encodePairingPayload,
  setupHousehold,
  starterCategories,
  unlockHousehold,
} from "../dist/index.js";
import { createSqlJsExecutor, createSqliteHouseholdStore, ensureSqliteSchema } from "../dist/sqlite.js";

const require = createRequire(import.meta.url);

test("starter categories include savings and business", () => {
  const names = starterCategories().map((row) => row.name);
  assert.ok(names.includes("Groceries"));
  assert.ok(names.includes("Server"));
  assert.ok(names.includes("Savings"));
  assert.equal(starterCategories().find((row) => row.name === "Savings")?.excludeFromSpending, true);
});

test("pairing payload round trip", () => {
  const encoded = encodePairingPayload({
    origin: "https://finance.liteweb.info/extra",
    code: "abcdefghijklmnopqrstuvwxyz",
  });
  const decoded = decodePairingPayload(encoded);
  assert.equal(decoded?.origin, "https://finance.liteweb.info");
  assert.equal(decoded?.code, "abcdefghijklmnopqrstuvwxyz");
});

test("local setup creates an empty household and unlocks it", async () => {
  const initSqlJs = require("sql.js");
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  const executor = createSqlJsExecutor(db);
  await ensureSqliteSchema(executor);
  const store = createSqliteHouseholdStore(executor);
  const snapshot = await setupHousehold(store, {
    householdName: "Haddad",
    name: "Alain",
    email: "Alain@Example.com",
    password: "correct horse",
    booksCurrency: "lbp",
    displayCurrency: "USD",
    entryCurrency: "LBP",
    invoiceBrandName: "Liteweb",
  });
  assert.equal(snapshot.household.name, "Haddad");
  assert.equal(snapshot.household.booksCurrency, "LBP");
  assert.equal(snapshot.owner.email, "alain@example.com");
  assert.equal(snapshot.categories.length, starterCategories().length);
  assert.equal(snapshot.ownPlace?.kind, "OWN");
  await assert.rejects(() => unlockHousehold(store, "alain@example.com", "wrong-password"), /wrong/i);
  const opened = await unlockHousehold(store, "alain@example.com", "correct horse");
  assert.equal(opened.snapshot.household.id, snapshot.household.id);
  await assert.rejects(
    () => setupHousehold(store, { name: "Other", email: "other@example.com", password: "correct horse" }),
    /already has a household/,
  );
});

test("sqlite books save an expense and income", async () => {
  const initSqlJs = require("sql.js");
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  const executor = createSqlJsExecutor(db);
  await ensureSqliteSchema(executor);
  const store = createSqliteHouseholdStore(executor);
  const snapshot = await setupHousehold(store, {
    householdName: "Haddad",
    name: "Alain",
    email: "books@example.com",
    password: "correct horse",
    booksCurrency: "USD",
    displayCurrency: "USD",
    entryCurrency: "USD",
    invoiceBrandName: "Liteweb",
  });
  assert.ok(snapshot.ownPlace);
  let saves = 0;
  const books = createSqliteBooks(store, async () => {
    saves += 1;
  });
  const categoryId = snapshot.categories[0].id;

  const transfer = await books.runAction("add-transfer", JSON.stringify({ amount: "5.00" }));
  assert.equal(transfer.ok, false);
  assert.match(transfer.error, /transfer/i);
  assert.equal(saves, 0);

  const missing = await books.runAction("add-expense", JSON.stringify({ amount: "1.00", categoryId: "missing" }));
  assert.equal(missing.ok, false);
  assert.match(missing.error, /category/i);
  assert.equal(saves, 0);

  const bare = createSqliteBooks(
    {
      async readSnapshot() {
        return snapshot;
      },
    },
    async () => {
      throw new Error("should not save");
    },
  );
  const denied = await bare.runAction("add-income", JSON.stringify({ amount: "5", kind: "OTHER" }));
  assert.equal(denied.ok, false);
  assert.match(denied.error, /SQL/);

  const expense = await books.runAction(
    "add-expense",
    JSON.stringify({
      amount: "12.50",
      description: "Milk",
      categoryId,
      moneyPlaceId: snapshot.ownPlace.id,
      date: "2026-12-13",
      funding: "OWN",
      receiptDataUrl: "data:image/png;base64,aaaa",
    }),
  );
  assert.equal(expense.ok, true);
  assert.equal(saves, 1);
  const expenses = await executor.all(
    "SELECT amount, description, receiptMime, receiptPath, funding, categoryId FROM Expense",
  );
  assert.equal(Number(expenses[0].amount), 1250);
  assert.equal(expenses[0].description, "Milk");
  assert.equal(expenses[0].receiptMime, "image/png");
  assert.equal(expenses[0].receiptPath, "data:image/png;base64,aaaa");
  assert.equal(expenses[0].funding, "OWN");
  assert.equal(expenses[0].categoryId, categoryId);

  const income = await books.runAction(
    "add-income",
    JSON.stringify({ amount: "1000", kind: "SALARY", description: "Pay", date: "2026-12-01" }),
  );
  assert.equal(income.ok, true);
  assert.equal(saves, 2);
  const incomes = await executor.all("SELECT amount, kind, description, moneyPlaceId FROM Income");
  assert.equal(Number(incomes[0].amount), 100000);
  assert.equal(incomes[0].kind, "SALARY");
  assert.equal(incomes[0].description, "Pay");
  assert.equal(incomes[0].moneyPlaceId, snapshot.ownPlace.id);

  const activity = await books.activity();
  assert.equal(activity.length, 2);
  const incomeRow = activity.find((row) => row.positive);
  const expenseRow = activity.find((row) => !row.positive);
  assert.equal(incomeRow?.label, "Pay");
  assert.equal(incomeRow?.amount, 100000);
  assert.equal(expenseRow?.label, "Milk");
  assert.equal(expenseRow?.amount, 1250);
  const found = await books.activity("milk");
  assert.equal(found.length, 1);
  assert.equal(found[0].id, expenseRow?.id);
  const empty = await bare.activity("milk");
  assert.deepEqual(empty, []);
  const spending = await books.spending();
  assert.equal(spending.length, 1);
  assert.equal(spending[0]?.categoryName.length > 0, true);
  assert.equal(spending[0]?.amount, 1250);
  assert.equal(spending[0]?.date, "2026-12-13");
  const incomeRows = await books.income();
  assert.equal(incomeRows.length, 1);
  assert.equal(incomeRows[0]?.kind, "SALARY");
  assert.equal(incomeRows[0]?.amount, 100000);
  assert.equal(incomeRows[0]?.date, "2026-12-01");

  const bill = await books.runAction("add-bill", JSON.stringify({ name: "Rent", amount: "40", dueDay: "10" }));
  assert.equal(bill.ok, true);
  assert.equal(saves, 3);
  const bills = await executor.all("SELECT name, amount, dueDay FROM Bill");
  assert.equal(bills[0].name, "Rent");
  assert.equal(Number(bills[0].amount), 4000);
  assert.equal(Number(bills[0].dueDay), 10);

  const loan = await books.runAction(
    "create-loan",
    JSON.stringify({ name: "Car", monthlyAmount: "100", startMonth: "2026-01", endMonth: "2026-12" }),
  );
  assert.equal(loan.ok, true);
  const category = await books.runAction("add-category", JSON.stringify({ name: "Custom", kind: "BUSINESS" }));
  assert.equal(category.ok, true);
  const duplicate = await books.runAction("create-category", JSON.stringify({ name: "Custom", kind: "FAMILY" }));
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /already in use/i);
});
