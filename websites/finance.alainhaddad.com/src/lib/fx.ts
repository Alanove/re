/**
 * FX helpers. Rate means: `rate` units of `fromCurrency` = 1 unit of `toCurrency`
 * (e.g. 89500 LBP = 1 USD). Amounts are integer minor units (2 decimal places).
 */

export type FxQuote = {
  fromCurrency: string;
  toCurrency: string;
  rate: string;
};

export function parseRate(rate: string): number {
  const value = Number(String(rate).replace(/,/g, "").trim());
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Invalid FX rate");
  }
  return value;
}

/** Convert minor units from → to using rate (from per 1 to). */
export function convertMinor(
  amountMinor: number | bigint,
  fromCurrency: string,
  toCurrency: string,
  rates: FxQuote[]
): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) {
    return Number(amountMinor);
  }

  const direct = rates.find(
    (row) => row.fromCurrency.toUpperCase() === from && row.toCurrency.toUpperCase() === to
  );
  if (direct) {
    const rate = parseRate(direct.rate);
    const major = Number(amountMinor) / 100;
    return Math.round((major / rate) * 100);
  }

  const inverse = rates.find(
    (row) => row.fromCurrency.toUpperCase() === to && row.toCurrency.toUpperCase() === from
  );
  if (inverse) {
    const rate = parseRate(inverse.rate);
    const major = Number(amountMinor) / 100;
    return Math.round(major * rate * 100);
  }

  throw new Error(`No FX rate for ${from} → ${to}`);
}

/** How many units of `books` equal 1 unit of `other`, when a quote exists. */
export function booksPerOneUnit(books: string, other: string, rates: FxQuote[]): string | null {
  const from = books.toUpperCase();
  const to = other.toUpperCase();
  if (from === to) return null;

  const direct = rates.find(
    (row) => row.fromCurrency.toUpperCase() === from && row.toCurrency.toUpperCase() === to
  );
  if (direct) {
    try {
      return formatPlainRate(parseRate(direct.rate));
    } catch {
      return null;
    }
  }

  const inverse = rates.find(
    (row) => row.fromCurrency.toUpperCase() === to && row.toCurrency.toUpperCase() === from
  );
  if (!inverse) return null;
  try {
    return formatPlainRate(1 / parseRate(inverse.rate));
  } catch {
    return null;
  }
}

function formatPlainRate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  return String(Math.round(value * 1e8) / 1e8);
}

/** Drop either direction of a pair and store `books` per 1 `other`. */
export function quotesWithBooksPerUnit(
  rates: FxQuote[],
  books: string,
  other: string,
  booksPerOne: number
): FxQuote[] {
  const from = books.toUpperCase();
  const to = other.toUpperCase();
  const rest = rates.filter((row) => {
    const a = row.fromCurrency.toUpperCase();
    const b = row.toCurrency.toUpperCase();
    return !((a === from && b === to) || (a === to && b === from));
  });
  return [...rest, { fromCurrency: from, toCurrency: to, rate: String(booksPerOne) }];
}

/** Round minor units to the nearest whole major unit (e.g. bank whole-dollar credit). */
export function roundMinorToWholeMajor(amountMinor: number | bigint): number {
  return Math.round(Number(amountMinor) / 100) * 100;
}

export function formatMajorFromMinor(amountMinor: number | bigint, maxFractionDigits = 2): string {
  const major = Number(amountMinor) / 100;
  return major.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}
