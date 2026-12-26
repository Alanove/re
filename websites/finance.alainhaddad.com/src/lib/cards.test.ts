import assert from "node:assert/strict";
import test from "node:test";
import { groupOpenCardBalances } from "./cards.js";

test("charges on the same card add up under one account", () => {
  const grouped = groupOpenCardBalances([
    {
      id: "cycle-now",
      creditCardId: "neo",
      cardName: "Neo Cedar Miles",
      payoffDay: 5,
      dueDate: "2026-12-05",
      total: 3200,
    },
    {
      id: "cycle-next",
      creditCardId: "neo",
      cardName: "Neo Cedar Miles",
      payoffDay: 5,
      dueDate: "2027-01-05",
      total: 2600,
    },
  ]);

  assert.equal(grouped.length, 1);
  assert.equal(grouped[0]?.id, "neo");
  assert.equal(grouped[0]?.cardName, "Neo Cedar Miles");
  assert.equal(grouped[0]?.total, 5800);
  assert.equal(grouped[0]?.dueDate, "2026-12-05");
});

test("separate cards stay separate and empty cycles are ignored", () => {
  const grouped = groupOpenCardBalances([
    {
      id: "cycle-a",
      creditCardId: "visa",
      cardName: "Visa",
      payoffDay: 10,
      dueDate: "2027-01-10",
      total: 1500,
    },
    {
      id: "cycle-empty",
      creditCardId: "visa",
      cardName: "Visa",
      payoffDay: 10,
      dueDate: "2026-12-10",
      total: 0,
    },
    {
      id: "cycle-b",
      creditCardId: "amex",
      cardName: "Amex",
      payoffDay: 20,
      dueDate: "2026-12-20",
      total: 800,
    },
  ]);

  assert.deepEqual(
    grouped.map((card) => ({ id: card.id, total: card.total, dueDate: card.dueDate })),
    [
      { id: "amex", total: 800, dueDate: "2026-12-20" },
      { id: "visa", total: 1500, dueDate: "2027-01-10" },
    ]
  );
});
