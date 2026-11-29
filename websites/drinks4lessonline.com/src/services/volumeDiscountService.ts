export type VolumeTierType = 'percent' | 'amount';

export interface VolumeTier {
  from: number;
  to: number | null;
  type: VolumeTierType;
  value: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function parseTiers(raw: unknown): VolumeTier[] {
  if (raw === null || raw === undefined || raw === '') {
    return [];
  }

  let data: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return [];
    }
    try {
      data = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(data)) {
    return [];
  }

  const tiers: VolumeTier[] = [];
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const from = Number((entry as { from?: unknown }).from);
    const toRaw = (entry as { to?: unknown }).to;
    const to = toRaw === null || toRaw === undefined ? null : Number(toRaw);
    const type = (entry as { type?: unknown }).type;
    const value = Number((entry as { value?: unknown }).value);

    if (!Number.isFinite(from) || from < 1) {
      continue;
    }
    if (type !== 'percent' && type !== 'amount') {
      continue;
    }
    if (!Number.isFinite(value) || value < 0) {
      continue;
    }
    if (to !== null && (!Number.isFinite(to) || to < from)) {
      continue;
    }

    tiers.push({
      from,
      to,
      type,
      value
    });
  }

  return tiers.sort((a, b) => a.from - b.from);
}

function tierMatchesQuantity(qty: number, tier: VolumeTier): boolean {
  if (qty < tier.from) {
    return false;
  }
  if (tier.to !== null && qty > tier.to) {
    return false;
  }
  return true;
}

export function unitPriceAfterDiscount(
  listPrice: number,
  qty: number,
  tiers: VolumeTier[]
): {
  listPrice: number;
  unitPrice: number;
  unitDiscount: number;
  discountPercent: number;
} {
  const list = roundMoney(Number(listPrice) || 0);
  const quantity = Math.max(0, Math.floor(Number(qty) || 0));
  const tier = tiers.find((t) => tierMatchesQuantity(quantity, t));

  if (!tier || quantity < 1) {
    return {
      listPrice: list,
      unitPrice: list,
      unitDiscount: 0,
      discountPercent: 0
    };
  }

  let unitPrice = list;
  if (tier.type === 'percent') {
    unitPrice = list * (1 - tier.value / 100);
  } else {
    unitPrice = list - tier.value;
  }
  unitPrice = Math.max(0, roundMoney(unitPrice));
  const unitDiscount = roundMoney(Math.max(0, list - unitPrice));
  const discountPercent =
    tier.type === 'percent'
      ? roundMoney(tier.value)
      : (list > 0 ? roundMoney((unitDiscount / list) * 100) : 0);

  return {
    listPrice: list,
    unitPrice,
    unitDiscount,
    discountPercent
  };
}

export function hasVolumeTiers(raw: unknown): boolean {
  return parseTiers(raw).length > 0;
}