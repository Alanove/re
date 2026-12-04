/**
 * Selling price rules for products and variants.
 *
 * A product discount is the gap between the product `price` and `compare_at_price`.
 * A variant `price` is the regular price of that variant. When the variant has no
 * compare-at price of its own, the product discount percent is applied to it.
 * Stored rows are never rewritten: the result is computed when a price is shown or charged.
 */

export interface PriceSource {
  price?: unknown;
  compare_at_price?: unknown;
}

export interface ResolvedPrice {
  /** Price the customer pays. */
  price: number;
  /** Regular price shown struck through, or null when there is no discount. */
  compareAt: number | null;
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return NaN;
  const n = parseFloat(String(value));
  return Number.isFinite(n) ? n : NaN;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Product price divided by product compare-at price, only when the product is discounted. */
export function getProductDiscountFactor(product: PriceSource | null | undefined): number | null {
  if (!product) return null;
  const price = toNumber(product.price);
  const compareAt = toNumber(product.compare_at_price);
  if (Number.isFinite(price) && Number.isFinite(compareAt) && price > 0 && compareAt > price) {
    return price / compareAt;
  }
  return null;
}

/** Whole-number discount percent of the product (0 when the product is not discounted). */
export function getProductDiscountPercent(product: PriceSource | null | undefined): number {
  const factor = getProductDiscountFactor(product);
  if (factor === null) return 0;
  return Math.round((1 - factor) * 100);
}

/**
 * Resolve the price a customer pays for a product, or for one of its variants.
 * Rules:
 * - No variant price: the product price and product compare-at.
 * - Variant has its own compare-at above its price: used as entered.
 * - Variant price without compare-at, product discounted: variant price times the product factor.
 * - Otherwise: the variant price as entered.
 */
export function resolveSellingPrice(
  product: PriceSource,
  variant?: PriceSource | null
): ResolvedPrice {
  const productPrice = toNumber(product.price);
  const productCompareAt = toNumber(product.compare_at_price);
  const safeProductPrice = Number.isFinite(productPrice) ? productPrice : 0;
  const productResolved: ResolvedPrice = {
    price: safeProductPrice,
    compareAt: Number.isFinite(productCompareAt) && productCompareAt > safeProductPrice ? productCompareAt : null
  };

  if (!variant) return productResolved;

  const variantPrice = toNumber(variant.price);
  if (!Number.isFinite(variantPrice)) return productResolved;

  const variantCompareAt = toNumber(variant.compare_at_price);
  if (Number.isFinite(variantCompareAt) && variantCompareAt > variantPrice) {
    return { price: variantPrice, compareAt: variantCompareAt };
  }

  const factor = getProductDiscountFactor(product);
  if (factor !== null) {
    return { price: round2(variantPrice * factor), compareAt: variantPrice };
  }

  return { price: variantPrice, compareAt: null };
}

/** Adds `selling_price` and `selling_compare_at` to every variant. */
export function attachSellingPricesToVariants(product: PriceSource, variants: any[]): void {
  for (const variant of variants) {
    if (!variant) continue;
    const resolved = resolveSellingPrice(product, variant);
    variant.selling_price = resolved.price;
    variant.selling_compare_at = resolved.compareAt;
  }
}
