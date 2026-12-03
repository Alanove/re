import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addYearsIso,
  parseRecurrence,
  renewalAction,
  renewalIsDue,
} from "./invoice-renewal.js";

describe("invoice renewals", () => {
  it("adds one year and keeps the same day", () => {
    assert.equal(addYearsIso("2026-12-15"), "2027-12-15");
    assert.equal(addYearsIso("2026-01-01"), "2027-01-01");
  });

  it("moves Feb 29 to Feb 28 in a non-leap year and keeps it in a leap year", () => {
    assert.equal(addYearsIso("2024-02-29"), "2025-02-28");
    assert.equal(addYearsIso("2024-02-29", 4), "2028-02-29");
  });

  it("rejects malformed dates", () => {
    assert.throws(() => addYearsIso("15/12/2026"));
  });

  it("parses recurrence strictly", () => {
    assert.equal(parseRecurrence("YEARLY"), "YEARLY");
    assert.equal(parseRecurrence("yearly"), "NONE");
    assert.equal(parseRecurrence(null), "NONE");
    assert.equal(parseRecurrence("MONTHLY"), "NONE");
  });

  it("flags renewals inside the reminder window or overdue", () => {
    assert.equal(renewalIsDue("2027-12-15", "2027-11-15"), true);
    assert.equal(renewalIsDue("2027-12-15", "2027-11-14"), false);
    assert.equal(renewalIsDue("2027-12-15", "2028-01-02"), true);
    assert.equal(renewalIsDue("2027-12-15", "2026-12-15"), false);
  });

  it("creates a reminder only for a fully paid yearly invoice without one", () => {
    assert.equal(
      renewalAction({ recurrence: "YEARLY", status: "PAID", existing: null }),
      "create"
    );
    assert.equal(
      renewalAction({ recurrence: "NONE", status: "PAID", existing: null }),
      "none"
    );
    assert.equal(
      renewalAction({ recurrence: "YEARLY", status: "PARTIAL", existing: null }),
      "none"
    );
  });

  it("never recreates an issued or dismissed reminder", () => {
    for (const status of ["ISSUED", "DISMISSED", "PENDING"]) {
      assert.equal(
        renewalAction({ recurrence: "YEARLY", status: "PAID", existing: { status } }),
        "none"
      );
    }
  });

  it("removes a pending reminder when the invoice stops being fully paid", () => {
    assert.equal(
      renewalAction({
        recurrence: "YEARLY",
        status: "PARTIAL",
        existing: { status: "PENDING" },
      }),
      "remove"
    );
    assert.equal(
      renewalAction({
        recurrence: "YEARLY",
        status: "UNPAID",
        existing: { status: "PENDING" },
      }),
      "remove"
    );
  });

  it("leaves issued and dismissed reminders when payments are removed", () => {
    for (const status of ["ISSUED", "DISMISSED"]) {
      assert.equal(
        renewalAction({ recurrence: "YEARLY", status: "UNPAID", existing: { status } }),
        "none"
      );
    }
  });
});
