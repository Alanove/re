import assert from "node:assert/strict";
import test from "node:test";
import { SavingsMoveError, resolveMovePricing, savingsReceivedFromBooks } from "./savings-move.js";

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

test("an entered euro rate converts the books amount", () => {
  const pricing = resolveMovePricing({
    booksCurrency: "USD",
    potCurrency: "EUR",
    potKind: "CASH",
    storedPricePerGram: 0,
    storedRates: [],
    enteredRate: "1.10",
    enteredPrice: null,
  });
  assert.equal(pricing.fxToSave?.rate, "1.1");
  const received = savingsReceivedFromBooks({
    booksAmount: 110_00,
    booksCurrency: "USD",
    potKind: "CASH",
    potCurrency: "EUR",
    unitPricePerGram: 0,
    rates: pricing.rates,
  });
  assert.equal(received.potAmount, 100_00);
});

test("gold uses the price entered on the move", () => {
  const pricing = resolveMovePricing({
    booksCurrency: "USD",
    potCurrency: "USD",
    potKind: "GOLD",
    storedPricePerGram: 50_00,
    storedRates: [],
    enteredRate: null,
    enteredPrice: "100",
  });
  assert.equal(pricing.priceToSave, 100_00);
  assert.equal(pricing.fxToSave, null);
  const received = savingsReceivedFromBooks({
    booksAmount: 100_00,
    booksCurrency: "USD",
    potKind: "GOLD",
    potCurrency: "USD",
    unitPricePerGram: pricing.unitPricePerGram,
    rates: pricing.rates,
  });
  assert.equal(received.quantityMg, BigInt(1000));
});

test("a foreign-currency move without a rate is refused", () => {
  assert.throws(
    () =>
      resolveMovePricing({
        booksCurrency: "USD",
        potCurrency: "EUR",
        potKind: "CASH",
        storedPricePerGram: 0,
        storedRates: [],
        enteredRate: "",
        enteredPrice: null,
      }),
    /1 EUR/
  );
});
