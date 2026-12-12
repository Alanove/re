import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import {
  decodePairingPayload,
  encodePairingPayload,
  starterCategories,
} from "../dist/index.js";
import { createSqlJsExecutor, createSqliteHouseholdStore, ensureSqliteSchema } from "../dist/sqlite.js";
import { setupHousehold, unlockHousehold } from "../dist/index.js";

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
