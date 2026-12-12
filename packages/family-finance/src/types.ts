import { z } from "zod";
import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_HOUSEHOLD_NAME, DEFAULT_INVOICE_BRAND } from "./catalog.js";

const allowed = new Set<string>(CURRENCIES);

const currency = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code"))
  .pipe(z.string().refine((value) => allowed.has(value), "That currency is not available"));

export const setupInputSchema = z.object({
  householdName: z.string().trim().min(1).max(80).default(DEFAULT_HOUSEHOLD_NAME),
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z
    .string()
    .trim()
    .max(200)
    .transform((value) => value.toLowerCase())
    .pipe(z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email")),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  booksCurrency: currency.default(DEFAULT_CURRENCY),
  displayCurrency: currency.default(DEFAULT_CURRENCY),
  entryCurrency: currency.default(DEFAULT_CURRENCY),
  invoiceBrandName: z.string().trim().min(1).max(80).default(DEFAULT_INVOICE_BRAND),
});

export type SetupInput = z.input<typeof setupInputSchema>;
export type ParsedSetup = z.output<typeof setupInputSchema>;

export type HouseholdSnapshot = {
  household: {
    id: string;
    name: string;
    currency: string;
    booksCurrency: string;
    displayCurrency: string;
    entryCurrency: string;
    invoiceTaxBps: number;
    invoiceBrandName: string;
  };
  owner: {
    userId: string;
    memberId: string;
    name: string;
    email: string;
    role: string;
  };
  categories: Array<{
    id: string;
    name: string;
    kind: string;
    requiresBusiness: boolean;
    excludeFromSpending: boolean;
  }>;
  billableCategories: Array<{
    id: string;
    name: string;
    defaultPrice: number;
  }>;
  ownPlace: {
    id: string;
    name: string;
    kind: string;
  } | null;
};

export type StoredAccount = {
  userId: string;
  email: string;
  passwordHash: string;
};

export type StoredSession = {
  token: string;
  userId: string;
  expiresAt: string;
};

export interface HouseholdStore {
  hasHousehold(): Promise<boolean>;
  createHousehold(input: ParsedSetup, passwordHash: string): Promise<HouseholdSnapshot>;
  readSnapshot(): Promise<HouseholdSnapshot | null>;
  findAccountByEmail(email: string): Promise<StoredAccount | null>;
  createSession(userId: string): Promise<StoredSession>;
  readSession(token: string): Promise<StoredSession | null>;
  deleteSession(token: string): Promise<void>;
}
