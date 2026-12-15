export type FxQuote = {
  fromCurrency: string;
  toCurrency: string;
  rate: string;
};

function parseRate(rate: string): number {
  const value = Number(String(rate).replace(/,/g, "").trim());
  if (!Number.isFinite(value) || value <= 0) throw new Error("Invalid FX rate");
  return value;
}

export function convertMinor(
  amountMinor: number | bigint,
  fromCurrency: string,
  toCurrency: string,
  rates: FxQuote[]
): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return Number(amountMinor);

  const direct = rates.find(
    (row) => row.fromCurrency.toUpperCase() === from && row.toCurrency.toUpperCase() === to
  );
  if (direct) {
    const major = Number(amountMinor) / 100;
    return Math.round((major / parseRate(direct.rate)) * 100);
  }

  const inverse = rates.find(
    (row) => row.fromCurrency.toUpperCase() === to && row.toCurrency.toUpperCase() === from
  );
  if (inverse) {
    const major = Number(amountMinor) / 100;
    return Math.round(major * parseRate(inverse.rate) * 100);
  }

  throw new Error(`No FX rate for ${from} → ${to}`);
}

export function roundMinorToWholeMajor(amountMinor: number | bigint): number {
  return Math.round(Number(amountMinor) / 100) * 100;
}
