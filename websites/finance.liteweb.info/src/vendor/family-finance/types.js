import { z } from "zod";
import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_HOUSEHOLD_NAME, DEFAULT_INVOICE_BRAND } from "./catalog.js";
const allowed = new Set(CURRENCIES);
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
