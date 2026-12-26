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
export {
  ROLES,
  canAccessPlan,
  canAccessReports,
  canAccessSavings,
  canAccessWork,
  canAddIncome,
  canManageDebts,
  canManageInvites,
  isAdultRole,
} from "./roles.js";
export type { Role } from "./roles.js";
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
export {
  DEFAULT_TENANT_ORIGIN,
  homeFromSnapshot,
  loadConnectorActivity,
  loadConnectorHome,
  loginTenant,
  pairConnector,
  registerTenant,
} from "./books.js";
export type { Books, ConnectorKind, RemoteSession, TenantAccountInput } from "./books.js";
export { createApiBooks, createSqliteBooks } from "./connectors.js";
export type { BooksActionResult, BooksWithActions } from "./connectors.js";
export { formatMoney } from "./home.js";
export type { HomeView } from "./home.js";
export {
  categorySpendByPeriod,
  defaultCategoryId,
  formatPeriodLabel,
  incomeAsCategoryRows,
  incomeKindFilter,
  incomeKindLabel,
  isSpendingReportRow,
  monthsBetween,
  periodKey,
  periodKeysForSpendingRange,
  periodKeysFromDates,
  periodKeysFromMonthKeys,
  spendingInRange,
  yearsBetween,
} from "./reports.js";
export type {
  CategoryPeriodSeries,
  IncomeReportRow,
  PeriodGrain,
  SpendingRangeId,
  SpendingReportRow,
} from "./reports.js";
export type {
  HouseholdSnapshot,
  HouseholdStore,
  ParsedSetup,
  SetupInput,
  StoredAccount,
  StoredSession,
} from "./types.js";
