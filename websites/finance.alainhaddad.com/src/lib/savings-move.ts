import { convertMinor, type FxQuote } from "@/lib/fx";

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
