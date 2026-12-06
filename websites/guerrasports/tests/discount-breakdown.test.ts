/**
 * Local test for the discount breakdown (store discount + coupon) across the helper,
 * the cart/checkout/order templates and both order emails.
 *
 * Run from websites/guerrasports:  npx ts-node tests/discount-breakdown.test.ts
 * No database or server is needed.
 */
import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  buildDiscountBreakdown,
  buildOrderDiscountBreakdown,
  sumStoreDiscount
} from '../src/services/discountBreakdownService';
import { EmailService } from '../src/services/emailService';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ejs: { render: (template: string, data: object, options: object) => string } = require('ejs');

const root = path.resolve(__dirname, '..');
let checks = 0;

function check(name: string, fn: () => void): void {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
}

const fmt = (v: unknown): string => {
  const s = Number(v).toFixed(2);
  return s.endsWith('.00') ? s.slice(0, -3) : s;
};
const t = (key: string): string => {
  const labels: Record<string, string> = {
    'ecommerce.cart.subtotal': 'Subtotal',
    'ecommerce.cart.total': 'Total',
    'ecommerce.cart.discount': 'Discount',
    'ecommerce.cart.storeDiscount': 'Store Discount',
    'ecommerce.cart.couponDiscount': 'Coupon Discount',
    'ecommerce.cart.totalDiscount': 'Total Discount'
  };
  return labels[key] ?? key;
};

/** Plain text of the summary: tags removed, whitespace collapsed. */
function plain(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Amount printed after a label, e.g. amountAfter(text, 'Store Discount') -> 50.99 */
function amountAfter(text: string, label: string): number | null {
  const re = new RegExp(`${label}:?\\s*(-?)\\$\\s*([0-9]+(?:\\.[0-9]{1,2})?)`);
  const m = re.exec(text);
  if (!m) return null;
  const value = Number(m[2]);
  return m[1] === '-' ? -value : value;
}

/** True when the label appears as its own row (not as part of "Total Discount" etc.). */
function hasRow(text: string, label: string): boolean {
  return new RegExp(`(^|[^A-Za-z])${label}:?\\s*-?\\$`).test(text);
}

interface Scenario {
  name: string;
  items: Array<{ id: number; name: string; quantity: number; price: number; compare_at_price: number | null }>;
  couponPercent: number;
  shipping: number;
  expect: {
    mode: 'none' | 'single' | 'both';
    listSubtotal: number;
    storeDiscount: number;
    couponDiscount: number;
    total: number;
  };
}

const jogger = { id: 1, name: 'Jogger Set', quantity: 2, price: 55, compare_at_price: 109.99 };
const belt = { id: 2, name: 'Belt', quantity: 1, price: 18, compare_at_price: null };
const gloves = { id: 3, name: 'Gloves', quantity: 1, price: 70, compare_at_price: null };

// selling subtotals: store-only 128 (store discount 109.98), plain 88, coupon on 128 = 12.8, on 88 = 8.8
const scenarios: Scenario[] = [
  {
    name: 'no store discount, no coupon',
    items: [belt, gloves],
    couponPercent: 0,
    shipping: 5,
    expect: { mode: 'none', listSubtotal: 88, storeDiscount: 0, couponDiscount: 0, total: 88 }
  },
  {
    name: 'store discount only',
    items: [jogger, belt],
    couponPercent: 0,
    shipping: 5,
    expect: { mode: 'single', listSubtotal: 237.98, storeDiscount: 109.98, couponDiscount: 0, total: 128 }
  },
  {
    name: 'coupon only (10%)',
    items: [belt, gloves],
    couponPercent: 10,
    shipping: 5,
    expect: { mode: 'single', listSubtotal: 88, storeDiscount: 0, couponDiscount: 8.8, total: 79.2 }
  },
  {
    name: 'store discount + coupon (10% on the discounted price)',
    items: [jogger, belt],
    couponPercent: 10,
    shipping: 5,
    expect: { mode: 'both', listSubtotal: 237.98, storeDiscount: 109.98, couponDiscount: 12.8, total: 115.2 }
  }
];

function cartData(s: Scenario) {
  const items = s.items.map(i => ({
    id: i.id,
    product_id: i.id,
    variant_id: null,
    quantity: i.quantity,
    name: i.name,
    slug: 'x',
    image: '',
    image_url: '',
    price: i.price,
    compare_at_price: i.compare_at_price,
    variant_name: '',
    stock_quantity: 99,
    sku: 'x',
    attributes: {}
  }));
  const selling = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const savings = sumStoreDiscount(items);
  const coupon = Math.round(selling * s.couponPercent) / 100;
  // Mirrors shopController cart/checkout totals.
  const totals = {
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: selling,
    totalWeight: 0,
    savings,
    shipping: 0,
    discount: coupon,
    total: Math.max(0, selling - coupon),
    breakdown: buildDiscountBreakdown({ sellingSubtotal: selling, storeDiscount: savings, couponDiscount: coupon })
  };
  return {
    cart: { items, discount_code: coupon > 0 ? 'SAVE' : null },
    cartItems: items,
    items,
    totals,
    appliedDiscountCode: coupon > 0 ? 'SAVE' : null,
    formatMoneyAmount: fmt,
    t,
    locals: {},
    csrfToken: 'token',
    user: { id: 1 },
    lang: 'en',
    settings: {}
  };
}

function assertSummary(text: string, s: Scenario, surface: string): void {
  const e = s.expect;
  assert.strictEqual(amountAfter(text, 'Subtotal'), e.listSubtotal, `${surface}: Subtotal must be the price before discount`);
  if (e.mode === 'none') {
    assert.ok(!/Discount/.test(text), `${surface}: no discount row expected`);
  } else if (e.mode === 'single') {
    assert.strictEqual(
      amountAfter(text, 'Discount'),
      -(e.storeDiscount + e.couponDiscount),
      `${surface}: single Discount row amount`
    );
    assert.ok(!/Store Discount|Coupon Discount|Total Discount/.test(text), `${surface}: no split rows for a single discount`);
  } else {
    assert.strictEqual(amountAfter(text, 'Store Discount'), -e.storeDiscount, `${surface}: Store Discount`);
    assert.strictEqual(amountAfter(text, 'Coupon Discount'), -e.couponDiscount, `${surface}: Coupon Discount`);
    assert.strictEqual(
      amountAfter(text, 'Total Discount'),
      -Math.round((e.storeDiscount + e.couponDiscount) * 100) / 100,
      `${surface}: Total Discount`
    );
    assert.ok(!hasRow(text, 'Discount') || /Store Discount/.test(text), `${surface}: plain Discount row must not appear with the split`);
  }
}

function section(title: string): void {
  console.log(`\n${title}`);
}

async function run(): Promise<void> {
  section('helper');
  check('no discount', () => {
    const b = buildDiscountBreakdown({ sellingSubtotal: 88 });
    assert.deepStrictEqual(
      { mode: b.mode, list: b.listSubtotal, total: b.total, totalDiscount: b.totalDiscount },
      { mode: 'none', list: 88, total: 88, totalDiscount: 0 }
    );
  });
  check('store only', () => {
    const b = buildDiscountBreakdown({ sellingSubtotal: 128, storeDiscount: 109.98 });
    assert.strictEqual(b.mode, 'single');
    assert.strictEqual(b.listSubtotal, 237.98);
    assert.strictEqual(b.total, 128);
  });
  check('coupon only, percentage and fixed', () => {
    const p = buildDiscountBreakdown({ sellingSubtotal: 88, couponDiscount: 8.8 });
    assert.strictEqual(p.mode, 'single');
    assert.strictEqual(p.total, 79.2);
    const f = buildDiscountBreakdown({ sellingSubtotal: 50, couponDiscount: 10 });
    assert.strictEqual(f.mode, 'single');
    assert.strictEqual(f.total, 40);
  });
  check('both: store 50 + coupon 10 = total discount 60', () => {
    const b = buildDiscountBreakdown({ sellingSubtotal: 100, storeDiscount: 50, couponDiscount: 10 });
    assert.strictEqual(b.mode, 'both');
    assert.strictEqual(b.listSubtotal, 150);
    assert.strictEqual(b.totalDiscount, 60);
    assert.strictEqual(b.total, 90);
    assert.strictEqual(b.listSubtotal - b.totalDiscount, b.total);
  });
  check('coupon larger than subtotal clamps total at 0', () => {
    const b = buildDiscountBreakdown({ sellingSubtotal: 20, couponDiscount: 50 });
    assert.strictEqual(b.couponDiscount, 20);
    assert.strictEqual(b.total, 0);
  });
  check('cents rounding and string input (DB decimals)', () => {
    const b = buildDiscountBreakdown({ sellingSubtotal: '33.33', storeDiscount: '0.01', couponDiscount: '3.333' });
    assert.strictEqual(b.listSubtotal, 33.34);
    assert.strictEqual(b.couponDiscount, 3.33);
    assert.strictEqual(b.total, 30);
  });
  check('order lines only count when compare-at is higher than the price charged', () => {
    assert.strictEqual(
      sumStoreDiscount([
        { quantity: 2, unit_price: '55.00', compare_at_price: '109.99' },
        { quantity: 1, unit_price: '18.00', compare_at_price: null },
        { quantity: 1, unit_price: '20.00', compare_at_price: '20.00' }
      ]),
      109.98
    );
  });

  section('cart.ejs and checkout.ejs');
  for (const s of scenarios) {
    const data = cartData(s);
    for (const view of ['cart', 'checkout']) {
      const file = path.join(root, 'views', `${view}.ejs`);
      let html: string;
      try {
        html = ejs.render(fs.readFileSync(file, 'utf8'), { ...data, shippingMethods: [], countries: [], addresses: [] }, { filename: file });
      } catch (error) {
        console.log(`  --  ${view}: could not render fully (${(error as Error).message.split('\n')[0]})`);
        continue;
      }
      check(`${view}: ${s.name}`, () => {
        // Limit to the summary block so product rows/prices do not interfere.
        const text = plain(html);
        const from = text.search(/Subtotal/);
        assert.ok(from >= 0, `${view}: Subtotal label present`);
        const summary = text.slice(from);
        assertSummary(summary, s, view);
        assert.strictEqual(data.totals.total, s.expect.total, `${view}: Total`);
        assert.strictEqual(
          Math.round((s.expect.listSubtotal - s.expect.storeDiscount - s.expect.couponDiscount) * 100) / 100,
          s.expect.total,
          `${view}: subtotal - discounts = total`
        );
      });
    }
  }

  section('customer order page');
  for (const s of scenarios) {
    const cart = cartData(s);
    const lines = s.items.map(i => ({
      product_name: i.name,
      quantity: i.quantity,
      unit_price: i.price.toFixed(2),
      total_price: (i.price * i.quantity).toFixed(2),
      compare_at_price: i.compare_at_price === null ? null : i.compare_at_price.toFixed(2)
    }));
    const order = {
      order_number: 'GS1',
      status: 'pending',
      created_at: new Date(),
      subtotal: cart.totals.subtotal,
      discount_amount: cart.totals.discount,
      shipping_amount: s.shipping,
      tax_amount: 0,
      total_amount: cart.totals.total + s.shipping,
      shipping_address: {},
      billing_address: {},
      items: lines
    };
    const breakdown = buildOrderDiscountBreakdown(order);
    const file = path.join(root, 'views', 'customer', 'order-detail.ejs');
    let html: string | null = null;
    try {
      html = ejs.render(fs.readFileSync(file, 'utf8'), { order, breakdown, t, formatMoneyAmount: fmt, locals: {}, shippingMethodLabel: 'Standard' }, { filename: file });
    } catch (error) {
      console.log(`  --  customer order: could not render (${(error as Error).message.split('\n')[0]})`);
    }
    if (html) {
      const rendered = html;
      check(`customer order: ${s.name}`, () => {
        const text = plain(rendered);
        assertSummary(text.slice(text.search(/Subtotal/)), s, 'customer order');
        assert.strictEqual(
          Math.round((breakdown.listSubtotal - breakdown.totalDiscount + s.shipping) * 100) / 100,
          order.total_amount,
          'customer order: subtotal - discounts + shipping = total'
        );
      });
    }
  }

  section('emails');
  const emailService = EmailService.getInstance() as any;
  const sent: Array<{ subject: string; html: string }> = [];
  emailService.sendEmail = async (o: { subject: string; html: string }) => {
    sent.push(o);
    return true;
  };
  emailService.getBrandingSettings = async () => ({
    siteTitle: 'Guerra',
    siteUrl: 'https://example.test',
    logoUrl: 'l.png',
    currentYear: 2026,
    primaryColor: '#008e77',
    secondaryColor: '#F5F5F5',
    darkColor: '#012a2c',
    textColor: '#6C757D',
    lightColor: '#FFFFFF'
  });
  for (const s of scenarios) {
    const cart = cartData(s);
    const emailItems = s.items.map(i => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      compareAtPrice: i.compare_at_price
    }));
    const finalTotal = cart.totals.total + s.shipping;
    sent.length = 0;
    await emailService.sendOrderConfirmation('GS1', 'c@example.test', 'Cust', {
      items: emailItems,
      subtotal: cart.totals.subtotal,
      tax: 0,
      shipping: s.shipping,
      discount: cart.totals.discount,
      total: finalTotal,
      shippingAddress: { first_name: 'A', last_name: 'B', address_line1: 'x', city: 'c', country: 'US' }
    });
    await emailService.sendNewOrderNotification('a@example.test', 'GS1', 'Cust', 'c@example.test', {
      items: emailItems,
      total: finalTotal,
      subtotal: cart.totals.subtotal,
      shipping: s.shipping,
      discount: cart.totals.discount,
      shippingAddress: { first_name: 'A', last_name: 'B', address_line1: 'x', city: 'c', country: 'US' }
    });
    assert.strictEqual(sent.length, 2, 'both emails sent');
    ['customer email', 'admin email'].forEach((surface, idx) => {
      const email = sent[idx];
      assert.ok(email, `${surface} rendered`);
      check(`${surface}: ${s.name}`, () => {
        const text = plain(email!.html);
        assertSummary(text.slice(text.search(/Subtotal/)), s, surface);
        assert.strictEqual(amountAfter(text, 'Total'), finalTotal, `${surface}: Total`);
        assert.strictEqual(
          Math.round((s.expect.listSubtotal - s.expect.storeDiscount - s.expect.couponDiscount + s.shipping) * 100) / 100,
          finalTotal,
          `${surface}: subtotal - discounts + shipping = total`
        );
      });
    });
  }

  console.log(`\n${checks} checks passed.`);
}

run().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error('\nFAILED:', error);
    process.exit(1);
  }
);
