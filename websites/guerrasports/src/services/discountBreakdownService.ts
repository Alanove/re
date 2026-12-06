/**
 * Single source of truth for how discounts are presented in the cart, checkout,
 * order pages and emails.
 *
 * Definitions
 * - sellingSubtotal: sum of the prices the customer is charged for the lines
 *   (already includes the store/product discount). This is what coupons, shipping
 *   rules and payments are calculated on.
 * - storeDiscount: sum of (compare-at price - selling price) * quantity for discounted lines.
 * - couponDiscount: amount taken off by a discount code, applied on the selling subtotal.
 * - listSubtotal: price before any discount (sellingSubtotal + storeDiscount).
 */

export type DiscountBreakdownMode = 'none' | 'single' | 'both';

export interface DiscountBreakdownInput {
  sellingSubtotal: number | string | null | undefined;
  storeDiscount?: number | string | null | undefined;
  couponDiscount?: number | string | null | undefined;
}

export interface DiscountBreakdown {
  /** Price before any discount; this is the figure shown as "Subtotal". */
  listSubtotal: number;
  /** Selling subtotal (after store discount, before coupon). */
  sellingSubtotal: number;
  storeDiscount: number;
  couponDiscount: number;
  totalDiscount: number;
  /** none: no discount, single: one kind of discount, both: store and coupon. */
  mode: DiscountBreakdownMode;
  /** Selling subtotal minus coupon, never below zero (shipping and tax excluded). */
  total: number;
}

export interface DiscountableLine {
  quantity: number | string;
  unit_price?: number | string | null | undefined;
  price?: number | string | null | undefined;
  compare_at_price?: number | string | null | undefined;
}

export function roundMoney(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return 0;
  }
  return Math.round(n * 100) / 100;
}

function nonNegativeMoney(value: unknown): number {
  return Math.max(0, roundMoney(value));
}

export function buildDiscountBreakdown(input: DiscountBreakdownInput): DiscountBreakdown {
  const sellingSubtotal = nonNegativeMoney(input.sellingSubtotal);
  const storeDiscount = nonNegativeMoney(input.storeDiscount);
  const couponDiscount = Math.min(nonNegativeMoney(input.couponDiscount), sellingSubtotal);
  const totalDiscount = roundMoney(storeDiscount + couponDiscount);
  const mode: DiscountBreakdownMode =
    storeDiscount > 0 && couponDiscount > 0 ? 'both' : totalDiscount > 0 ? 'single' : 'none';

  return {
    listSubtotal: roundMoney(sellingSubtotal + storeDiscount),
    sellingSubtotal,
    storeDiscount,
    couponDiscount,
    totalDiscount,
    mode,
    total: Math.max(0, roundMoney(sellingSubtotal - couponDiscount))
  };
}

/**
 * Breakdown of a placed order. `order.subtotal` is the amount charged for the lines
 * (after the store discount); the store discount is read from the order lines'
 * compare-at prices, so orders placed before those were stored simply show none.
 */
export function buildOrderDiscountBreakdown(order: {
  subtotal?: number | string | null | undefined;
  discount_amount?: number | string | null | undefined;
  items?: ReadonlyArray<DiscountableLine> | null | undefined;
}): DiscountBreakdown {
  return buildDiscountBreakdown({
    sellingSubtotal: order.subtotal,
    storeDiscount: sumStoreDiscount(order.items ?? []),
    couponDiscount: order.discount_amount
  });
}

/**
 * Store discount of a set of lines (cart items or order items): only lines whose
 * compare-at price is higher than the price charged count.
 */
export function sumStoreDiscount(lines: ReadonlyArray<DiscountableLine>): number {
  let total = 0;
  for (const line of lines) {
    const compareAt = Number(line.compare_at_price);
    const charged = Number(line.unit_price ?? line.price);
    const quantity = Number(line.quantity);
    if (Number.isFinite(compareAt) && Number.isFinite(charged) && Number.isFinite(quantity) && compareAt > charged) {
      total += (compareAt - charged) * quantity;
    }
  }
  return roundMoney(total);
}
