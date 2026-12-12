/** SQLite shape of the private Prisma schema. No tenant column: this file lives on the phone. */
export const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "emailVerified" INTEGER NOT NULL DEFAULT 0,
  "image" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Session" (
  "id" TEXT PRIMARY KEY,
  "expiresAt" TEXT NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "Account" (
  "id" TEXT PRIMARY KEY,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TEXT,
  "refreshTokenExpiresAt" TEXT,
  "scope" TEXT,
  "password" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Verification" (
  "id" TEXT PRIMARY KEY,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Household" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "booksCurrency" TEXT NOT NULL DEFAULT 'USD',
  "displayCurrency" TEXT NOT NULL DEFAULT 'USD',
  "entryCurrency" TEXT NOT NULL DEFAULT 'USD',
  "invoiceTaxBps" INTEGER NOT NULL DEFAULT 0,
  "invoiceBrandName" TEXT NOT NULL DEFAULT 'Liteweb',
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "FxRate" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "fromCurrency" TEXT NOT NULL,
  "toCurrency" TEXT NOT NULL,
  "rate" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  UNIQUE ("householdId", "fromCurrency", "toCurrency")
);

CREATE TABLE IF NOT EXISTS "Member" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Invite" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "token" TEXT NOT NULL UNIQUE,
  "role" TEXT NOT NULL,
  "email" TEXT,
  "createdById" TEXT NOT NULL,
  "expiresAt" TEXT NOT NULL,
  "usedAt" TEXT,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Business" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Category" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "requiresBusiness" INTEGER NOT NULL DEFAULT 0,
  "excludeFromSpending" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  UNIQUE ("householdId", "name")
);

CREATE TABLE IF NOT EXISTS "Customer" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "note" TEXT NOT NULL DEFAULT '',
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Service" (
  "id" TEXT PRIMARY KEY,
  "customerId" TEXT NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
  "kind" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "price" INTEGER NOT NULL,
  "renewalDate" TEXT NOT NULL,
  "remindDays" INTEGER NOT NULL DEFAULT 14,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "BillableCategory" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "defaultPrice" INTEGER NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  UNIQUE ("householdId", "name")
);

CREATE TABLE IF NOT EXISTS "SavingsAccount" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "quantityMg" INTEGER NOT NULL DEFAULT 0,
  "unitPricePerGram" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "CreditCard" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "payoffDay" INTEGER NOT NULL,
  "archivedAt" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "CardCycle" (
  "id" TEXT PRIMARY KEY,
  "creditCardId" TEXT NOT NULL REFERENCES "CreditCard"("id") ON DELETE CASCADE,
  "dueDate" TEXT NOT NULL,
  "settledAt" TEXT,
  "settledAmount" INTEGER
);

CREATE TABLE IF NOT EXISTS "Loan" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "monthlyAmount" INTEGER NOT NULL,
  "startMonth" TEXT NOT NULL,
  "endMonth" TEXT NOT NULL,
  "archivedAt" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "LoanPayment" (
  "id" TEXT PRIMARY KEY,
  "loanId" TEXT NOT NULL REFERENCES "Loan"("id") ON DELETE CASCADE,
  "month" TEXT NOT NULL,
  "paidAt" TEXT NOT NULL,
  UNIQUE ("loanId", "month")
);

CREATE TABLE IF NOT EXISTS "Bill" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "dueDay" INTEGER NOT NULL,
  "categoryId" TEXT REFERENCES "Category"("id") ON DELETE SET NULL,
  "endMonth" TEXT,
  "archivedAt" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "BillPayment" (
  "id" TEXT PRIMARY KEY,
  "billId" TEXT NOT NULL REFERENCES "Bill"("id") ON DELETE CASCADE,
  "month" TEXT NOT NULL,
  "outcome" TEXT NOT NULL DEFAULT 'CHARGED',
  "paidAt" TEXT NOT NULL,
  UNIQUE ("billId", "month")
);

CREATE TABLE IF NOT EXISTS "MoneyPlace" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT UNIQUE REFERENCES "Member"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "openingBalance" INTEGER NOT NULL DEFAULT 0,
  "archivedAt" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Debt" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "person" TEXT NOT NULL,
  "principal" INTEGER NOT NULL,
  "amount" INTEGER NOT NULL,
  "feeFixed" INTEGER NOT NULL DEFAULT 0,
  "monthlyInterestBps" INTEGER NOT NULL DEFAULT 0,
  "lastInterestMonth" TEXT,
  "date" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Forecast" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "month" TEXT NOT NULL,
  "savingsAccountId" TEXT REFERENCES "SavingsAccount"("id") ON DELETE SET NULL,
  "archivedAt" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "PayslipTemplate" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL DEFAULT 'Payslip',
  "salaryCurrency" TEXT NOT NULL DEFAULT 'LBP',
  "companyBps" INTEGER NOT NULL DEFAULT 600,
  "srspBps" INTEGER NOT NULL DEFAULT 600,
  "srspBase" TEXT NOT NULL DEFAULT 'BASIC',
  "appearFromDay" INTEGER NOT NULL DEFAULT 24,
  "savingsAccountId" TEXT REFERENCES "SavingsAccount"("id") ON DELETE SET NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "PayslipLine" (
  "id" TEXT PRIMARY KEY,
  "templateId" TEXT NOT NULL REFERENCES "PayslipTemplate"("id") ON DELETE CASCADE,
  "section" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "amount" INTEGER NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "startMonth" TEXT,
  "endMonth" TEXT,
  "active" INTEGER NOT NULL DEFAULT 1,
  UNIQUE ("templateId", "code")
);

CREATE TABLE IF NOT EXISTS "Invoice" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "customerId" TEXT NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "businessId" TEXT REFERENCES "Business"("id") ON DELETE SET NULL,
  "number" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'UNPAID',
  "issueDate" TEXT NOT NULL,
  "dueDate" TEXT NOT NULL,
  "taxBps" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT NOT NULL DEFAULT '',
  "recurrence" TEXT NOT NULL DEFAULT 'NONE',
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  UNIQUE ("householdId", "number")
);

CREATE TABLE IF NOT EXISTS "InvoiceLine" (
  "id" TEXT PRIMARY KEY,
  "invoiceId" TEXT NOT NULL REFERENCES "Invoice"("id") ON DELETE CASCADE,
  "categoryId" TEXT REFERENCES "BillableCategory"("id") ON DELETE SET NULL,
  "description" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unitAmount" INTEGER NOT NULL,
  "discountAmount" INTEGER NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "InvoiceRenewal" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "customerId" TEXT NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
  "sourceInvoiceId" TEXT NOT NULL UNIQUE REFERENCES "Invoice"("id") ON DELETE CASCADE,
  "nextDate" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "issuedInvoiceId" TEXT REFERENCES "Invoice"("id") ON DELETE SET NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Income" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "moneyPlaceId" TEXT REFERENCES "MoneyPlace"("id") ON DELETE SET NULL,
  "kind" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "customerId" TEXT REFERENCES "Customer"("id") ON DELETE SET NULL,
  "invoiceId" TEXT REFERENCES "Invoice"("id") ON DELETE SET NULL,
  "placeBalanceAfter" INTEGER,
  "householdCashAfter" INTEGER,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "InvoicePayment" (
  "id" TEXT PRIMARY KEY,
  "invoiceId" TEXT NOT NULL REFERENCES "Invoice"("id") ON DELETE CASCADE,
  "amount" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "incomeId" TEXT NOT NULL UNIQUE REFERENCES "Income"("id") ON DELETE CASCADE,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Expense" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "moneyPlaceId" TEXT REFERENCES "MoneyPlace"("id") ON DELETE SET NULL,
  "categoryId" TEXT NOT NULL REFERENCES "Category"("id") ON DELETE RESTRICT,
  "businessId" TEXT REFERENCES "Business"("id") ON DELETE SET NULL,
  "amount" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "funding" TEXT NOT NULL,
  "creditCardId" TEXT REFERENCES "CreditCard"("id") ON DELETE SET NULL,
  "cardCycleId" TEXT REFERENCES "CardCycle"("id") ON DELETE SET NULL,
  "loanPaymentId" TEXT UNIQUE REFERENCES "LoanPayment"("id") ON DELETE SET NULL,
  "debtId" TEXT REFERENCES "Debt"("id") ON DELETE SET NULL,
  "billPaymentId" TEXT UNIQUE REFERENCES "BillPayment"("id") ON DELETE SET NULL,
  "isCardPayoff" INTEGER NOT NULL DEFAULT 0,
  "receiptPath" TEXT,
  "receiptMime" TEXT,
  "placeBalanceAfter" INTEGER,
  "householdCashAfter" INTEGER,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "DebtEntry" (
  "id" TEXT PRIMARY KEY,
  "debtId" TEXT NOT NULL REFERENCES "Debt"("id") ON DELETE CASCADE,
  "kind" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "incomeId" TEXT UNIQUE REFERENCES "Income"("id") ON DELETE SET NULL,
  "expenseId" TEXT UNIQUE REFERENCES "Expense"("id") ON DELETE SET NULL,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "DebtRepayment" (
  "id" TEXT PRIMARY KEY,
  "debtId" TEXT NOT NULL REFERENCES "Debt"("id") ON DELETE CASCADE,
  "amount" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'REPAY',
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "MoneyTransfer" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "fromPlaceId" TEXT NOT NULL REFERENCES "MoneyPlace"("id") ON DELETE RESTRICT,
  "toPlaceId" TEXT NOT NULL REFERENCES "MoneyPlace"("id") ON DELETE RESTRICT,
  "amount" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "fromPlaceBalanceAfter" INTEGER,
  "toPlaceBalanceAfter" INTEGER,
  "householdCashAfter" INTEGER,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "SavingsMove" (
  "id" TEXT PRIMARY KEY,
  "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE,
  "memberId" TEXT NOT NULL REFERENCES "Member"("id") ON DELETE CASCADE,
  "placeId" TEXT NOT NULL REFERENCES "MoneyPlace"("id") ON DELETE RESTRICT,
  "savingsAccountId" TEXT NOT NULL REFERENCES "SavingsAccount"("id") ON DELETE RESTRICT,
  "direction" TEXT NOT NULL,
  "booksAmount" INTEGER NOT NULL,
  "potAmount" INTEGER NOT NULL,
  "quantityMg" INTEGER NOT NULL DEFAULT 0,
  "date" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "placeBalanceAfter" INTEGER,
  "householdCashAfter" INTEGER,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "PayslipReceipt" (
  "id" TEXT PRIMARY KEY,
  "templateId" TEXT NOT NULL REFERENCES "PayslipTemplate"("id") ON DELETE CASCADE,
  "month" TEXT NOT NULL,
  "fxFromCurrency" TEXT NOT NULL,
  "fxToCurrency" TEXT NOT NULL,
  "fxRateUsed" TEXT NOT NULL,
  "netPaidSalary" INTEGER NOT NULL,
  "netPaidBooks" INTEGER NOT NULL,
  "srspSalary" INTEGER NOT NULL,
  "srspBooks" INTEGER NOT NULL,
  "companyBooks" INTEGER NOT NULL,
  "incomeId" TEXT UNIQUE REFERENCES "Income"("id") ON DELETE SET NULL,
  "createdAt" TEXT NOT NULL,
  UNIQUE ("templateId", "month")
);

CREATE TABLE IF NOT EXISTS "PayslipReceiptLine" (
  "id" TEXT PRIMARY KEY,
  "receiptId" TEXT NOT NULL REFERENCES "PayslipReceipt"("id") ON DELETE CASCADE,
  "section" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "amount" INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS "SavingsTxn" (
  "id" TEXT PRIMARY KEY,
  "accountId" TEXT NOT NULL REFERENCES "SavingsAccount"("id") ON DELETE CASCADE,
  "date" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "kind" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "receiptId" TEXT REFERENCES "PayslipReceipt"("id") ON DELETE SET NULL,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "SchemaMeta" (
  "id" INTEGER PRIMARY KEY CHECK ("id" = 1),
  "version" INTEGER NOT NULL
);
`;
