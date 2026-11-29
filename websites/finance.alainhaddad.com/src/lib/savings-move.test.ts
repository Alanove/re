import assert from "node:assert/strict";
import test from "node:test";
import { SavingsMoveError, savingsReceivedFromBooks } from "./savings-move.js";

test("same-currency cash pot receives the books amount", () => {
  const received = savingsReceivedFromBooks({
    booksAmount: 150_00,
    booksCurrency: "USD",
    potKind: "CASH",
    potCurrency: "USD",
    unitPricePerGram: 0,
    rates: [],
  });
  assert.equal(received.potAmount, 150_00);
  assert.equal(received.quantityMg, BigInt(0));
});

test("metal converts books into milligrams at the price per gram", () => {
  const received = savingsReceivedFromBooks({
    booksAmount: 100_00,
    booksCurrency: "USD",
    potKind: "GOLD",
    potCurrency: "USD",
    unitPricePerGram: 50_00,
    rates: [],
  });
  assert.equal(received.potAmount, 100_00);
  assert.equal(received.quantityMg, BigInt(2000));
});

test("metal without a price is refused", () => {
  assert.throws(
    () =>
      savingsReceivedFromBooks({
        booksAmount: 100_00,
        booksCurrency: "USD",
        potKind: "SILVER",
        potCurrency: "USD",
        unitPricePerGram: 0,
        rates: [],
      }),
    SavingsMoveError
  );
});

test("a missing FX rate is refused", () => {
  assert.throws(
    () =>
      savingsReceivedFromBooks({
        booksAmount: 100_00,
        booksCurrency: "USD",
        potKind: "CASH",
        potCurrency: "EUR",
        unitPricePerGram: 0,
        rates: [],
      }),
    SavingsMoveError
  );
});
