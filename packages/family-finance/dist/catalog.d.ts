/** Spending categories created with a new household. Kinds match the private site seed. */
export declare const FAMILY_CATEGORY_NAMES: readonly ["Car", "Fuel", "Groceries", "Home", "Debt repayment"];
export declare const BUSINESS_CATEGORY_NAMES: readonly ["Server", "Domain", "Email", "Other business"];
export declare const SAVINGS_CATEGORY_NAME = "Savings";
export type StarterCategory = {
    name: string;
    kind: "FAMILY" | "BUSINESS" | "TRANSFER";
    requiresBusiness: boolean;
    excludeFromSpending: boolean;
};
export declare function starterCategories(): StarterCategory[];
/** Default freelance price list. Prices are minor units, same as the website. */
export declare const DEFAULT_BILLABLE: readonly [{
    readonly name: "Domain";
    readonly defaultPrice: 1500;
}, {
    readonly name: "Hosting";
    readonly defaultPrice: 10000;
}, {
    readonly name: "Microsoft Email";
    readonly defaultPrice: 5000;
}, {
    readonly name: "Website";
    readonly defaultPrice: 30000;
}];
export declare const DEFAULT_CURRENCY = "USD";
export declare const DEFAULT_INVOICE_BRAND = "Liteweb";
export declare const DEFAULT_HOUSEHOLD_NAME = "Our household";
export declare const CURRENCIES: readonly ["USD", "EUR", "LBP", "GBP"];
