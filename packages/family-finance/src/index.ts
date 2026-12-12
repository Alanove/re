export {
  BUSINESS_CATEGORY_NAMES,
  CURRENCIES,
  DEFAULT_BILLABLE,
  DEFAULT_CURRENCY,
  DEFAULT_HOUSEHOLD_NAME,
  DEFAULT_INVOICE_BRAND,
  FAMILY_CATEGORY_NAMES,
  SAVINGS_CATEGORY_NAME,
  starterCategories,
} from "./catalog.js";
export type { StarterCategory } from "./catalog.js";
export { BooksError, restoreSession, setupHousehold, unlockHousehold } from "./setup.js";
export { hashPassword, verifyPassword } from "./password.js";
export {
  PAIRING_TTL_MS,
  decodePairingPayload,
  encodePairingPayload,
  randomSecret,
  sha256Hex,
} from "./pairing.js";
export type { PairingPayload } from "./pairing.js";
export { setupInputSchema } from "./types.js";
export { formatMoney } from "./home.js";
export type { HomeView } from "./home.js";
export type {
  HouseholdSnapshot,
  HouseholdStore,
  ParsedSetup,
  SetupInput,
  StoredAccount,
  StoredSession,
} from "./types.js";
