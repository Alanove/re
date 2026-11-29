import { convertMinor, parseRate, quotesWithBooksPerUnit, type FxQuote } from "@/lib/fx";
import { toMinorUnits } from "@/lib/money";

export class SavingsMoveError extends Error {}

/**
 * What a savings pot gains when `booksAmount` leaves an account.
 * Metal pots turn that value into milligrams at the stored price per gram.
 */
export function savingsReceivedFromBooks(input: {
  booksAmount: number;
  booksCurrency: string;
  potKind: string;
  potCurrency: string;
  unitPricePerGram: number;
  rates: FxQuote[];
}): { potAmount: number; quantityMg: bigint } {
  if (input.booksAmount <= 0) {
    throw new SavingsMoveError("Amount must be positive.");
  }

  let potAmount: number;
  try {
    potAmount = convertMinor(
      input.booksAmount,
      input.booksCurrency,
      input.potCurrency,
      input.rates
    );
  } catch {
    throw new SavingsMoveError(
      `Set an FX rate between ${input.booksCurrency} and ${input.potCurrency} first.`
    );
  }
  if (potAmount <= 0) {
    throw new SavingsMoveError("That amount is too small after conversion.");
  }

  if (input.potKind === "GOLD" || input.potKind === "SILVER") {
    if (input.unitPricePerGram <= 0) {
      throw new SavingsMoveError("Set a price per gram on this savings pot first.");
    }
    const quantityMg = BigInt(Math.round((potAmount * 1000) / input.unitPricePerGram));
    if (quantityMg <= BigInt(0)) {
      throw new SavingsMoveError("That amount is too small to change the weight at the current price.");
    }
    return { potAmount, quantityMg };
  }

  return { potAmount, quantityMg: BigInt(0) };
}

export type MovePricing = {
  rates: FxQuote[];
  unitPricePerGram: number;
  fxToSave: { fromCurrency: string; toCurrency: string; rate: string } | null;
  priceToSave: number | null;
};

/** Rate and metal price for one move. The entered rate is books per 1 pot unit. */
export function resolveMovePricing(input: {
  booksCurrency: string;
  potCurrency: string;
  potKind: string;
  storedPricePerGram: number;
  storedRates: FxQuote[];
  enteredRate: string | null;
  enteredPrice: string | null;
}): MovePricing {
  const books = input.booksCurrency.toUpperCase();
  const pot = input.potCurrency.toUpperCase();
  const needsFx = books !== pot;
  const needsPrice = input.potKind === "GOLD" || input.potKind === "SILVER";

  let rates = input.storedRates;
  let fxToSave: MovePricing["fxToSave"] = null;
  if (needsFx) {
    let booksPerOne: number;
    try {
      booksPerOne = parseRate(input.enteredRate ?? "");
    } catch {
      throw new SavingsMoveError(`Enter how many ${books} equal 1 ${pot}.`);
    }
    rates = quotesWithBooksPerUnit(input.storedRates, books, pot, booksPerOne);
    fxToSave = { fromCurrency: books, toCurrency: pot, rate: String(booksPerOne) };
  }

  let unitPricePerGram = input.storedPricePerGram;
  let priceToSave: number | null = null;
  if (needsPrice) {
    let priceMinor = Number.NaN;
    if (input.enteredPrice && input.enteredPrice.trim() !== "") {
      try {
        priceMinor = toMinorUnits(input.enteredPrice);
      } catch {
        priceMinor = Number.NaN;
      }
    }
    if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
      throw new SavingsMoveError(`Enter the price per gram in ${pot}.`);
    }
    unitPricePerGram = priceMinor;
    priceToSave = priceMinor;
  }

  return { rates, unitPricePerGram, fxToSave, priceToSave };
}
