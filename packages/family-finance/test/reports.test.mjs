import assert from "node:assert/strict";
import test from "node:test";
import {
  categorySpendByPeriod,
  defaultCategoryId,
  incomeAsCategoryRows,
  periodKeysForSpendingRange,
  periodKeysFromMonthKeys,
  spendingInRange,
} from "../dist/index.js";

const rows = [
  { amount: 4000, date: "2026-01-08", categoryId: "fuel", categoryName: "Fuel" },
  { amount: 2500, date: "2026-02-03", categoryId: "fuel", categoryName: "Fuel" },
  { amount: 1800, date: "2026-02-11", categoryId: "food", categoryName: "Groceries" },
  { amount: 9000, date: "2025-12-20", categoryId: "fuel", categoryName: "Fuel" },
  { amount: 500, date: "2026-02-14", categoryId: "save", categoryName: "Savings", excludeFromSpending: true },
  { amount: 700, date: "2026-02-15", categoryId: "card", categoryName: "Card payoff", isCardPayoff: true },
];

test("groups a category across months and skips transfers", () => {
  const series = categorySpendByPeriod(rows, "month", ["2026-01", "2026-02"]);
  assert.equal(series[0]?.categoryName, "Fuel");
  assert.deepEqual(series[0]?.amounts, [4000, 2500]);
  assert.equal(series[0]?.total, 6500);
  assert.equal(series.some((row) => row.categoryName === "Savings"), false);
  assert.equal(defaultCategoryId(series), "fuel");
});

test("groups a category across years", () => {
  const keys = periodKeysFromMonthKeys(["2025-12", "2026-01", "2026-02"], "year");
  assert.deepEqual(keys, ["2025", "2026"]);
  const series = categorySpendByPeriod(rows, "year", keys);
  const fuel = series.find((row) => row.categoryId === "fuel");
  assert.deepEqual(fuel?.amounts, [9000, 6500]);
});

test("groups income kinds across months", () => {
  const income = incomeAsCategoryRows([
    { amount: 120000, date: "2026-01-05", kind: "FREELANCE" },
    { amount: 80000, date: "2026-02-02", kind: "FREELANCE" },
    { amount: 50000, date: "2026-02-10", kind: "SALARY" },
  ]);
  const series = categorySpendByPeriod(income, "month", ["2026-01", "2026-02"]);
  assert.equal(series[0]?.categoryName, "Freelance");
  assert.deepEqual(series[0]?.amounts, [120000, 80000]);
  assert.equal(defaultCategoryId(series, "Freelance"), "FREELANCE");
});

test("filters spending to this year and fills month keys", () => {
  const now = new Date("2026-02-20T12:00:00");
  const ranged = spendingInRange(rows, "this_year", now);
  assert.equal(ranged.every((row) => row.date.startsWith("2026")), true);
  assert.deepEqual(periodKeysForSpendingRange(ranged, "this_year", "month", now), ["2026-01", "2026-02"]);
});
