import assert from "node:assert/strict";
import test from "node:test";
import {
  billActiveInMonth,
  billDueDate,
  billMonthState,
  billOutcomeForMode,
  parseBillSettleMode,
} from "./bills.js";

test("settle mode defaults to charging an account", () => {
  assert.equal(parseBillSettleMode(undefined), "charge");
  assert.equal(parseBillSettleMode("nonsense"), "charge");
  assert.equal(parseBillSettleMode("paid"), "paid");
  assert.equal(parseBillSettleMode("dismiss"), "dismiss");
});

test("only the charge mode takes money", () => {
  assert.equal(billOutcomeForMode("charge"), "CHARGED");
  assert.equal(billOutcomeForMode("paid"), "NO_CHARGE");
  assert.equal(billOutcomeForMode("dismiss"), "DISMISSED");
});

test("dismissed months are neither paid nor unpaid", () => {
  const payments = [
    { month: "2026-11", outcome: "CHARGED" },
    { month: "2026-12", outcome: "DISMISSED" },
    { month: "2027-01", outcome: "NO_CHARGE" },
  ];
  assert.equal(billMonthState(payments, "2026-11"), "paid");
  assert.equal(billMonthState(payments, "2026-12"), "dismissed");
  assert.equal(billMonthState(payments, "2027-01"), "paid");
  assert.equal(billMonthState(payments, "2027-02"), "unpaid");
});

test("skips archived and ended bills", () => {
  assert.equal(
    billActiveInMonth({ endMonth: null, archivedAt: new Date() }, "2026-11"),
    false
  );
  assert.equal(
    billActiveInMonth({ endMonth: "2026-10", archivedAt: null }, "2026-11"),
    false
  );
  assert.equal(
    billActiveInMonth({ endMonth: "2026-12", archivedAt: null }, "2026-11"),
    true
  );
});

test("clamps due day to the month length", () => {
  assert.equal(billDueDate("2026-02", 31), "2026-02-28");
  assert.equal(billDueDate("2026-01", 15), "2026-01-15");
});
