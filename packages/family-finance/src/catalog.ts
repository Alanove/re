/** Spending categories created with a new household. Kinds match the private site seed. */
export const FAMILY_CATEGORY_NAMES = ["Car", "Fuel", "Groceries", "Home", "Debt repayment"] as const;

export const BUSINESS_CATEGORY_NAMES = ["Server", "Domain", "Email", "Other business"] as const;

export const SAVINGS_CATEGORY_NAME = "Savings";

export type StarterCategory = {
  name: string;
  kind: "FAMILY" | "BUSINESS" | "TRANSFER";
  requiresBusiness: boolean;
  excludeFromSpending: boolean;
};

export function starterCategories(): StarterCategory[] {
  return [
    ...FAMILY_CATEGORY_NAMES.map((name) => ({
      name,
      kind: "FAMILY" as const,
      requiresBusiness: false,
      excludeFromSpending: false,
    })),
    ...BUSINESS_CATEGORY_NAMES.map((name) => ({
      name,
      kind: "BUSINESS" as const,
      requiresBusiness: true,
      excludeFromSpending: false,
    })),
    {
      name: SAVINGS_CATEGORY_NAME,
      kind: "TRANSFER" as const,
      requiresBusiness: false,
      excludeFromSpending: true,
    },
  ];
}

/** Default freelance price list. Prices are minor units, same as the website. */
export const DEFAULT_BILLABLE = [
  { name: "Domain", defaultPrice: 15_00 },
  { name: "Hosting", defaultPrice: 100_00 },
  { name: "Microsoft Email", defaultPrice: 50_00 },
  { name: "Website", defaultPrice: 300_00 },
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_INVOICE_BRAND = "Liteweb";
export const DEFAULT_HOUSEHOLD_NAME = "Our household";

export const CURRENCIES = ["USD", "EUR", "LBP", "GBP"] as const;
