import { LitewebCategoryReport } from "@/components/liteweb-category-report";
import { prisma } from "@/lib/db";
import { requireReports } from "@/lib/session";
import type { SpendingReportRow } from "@/vendor/family-finance/index.js";

export default async function ReportsPage() {
  const { member } = await requireReports();
  const expenses = await prisma.expense.findMany({
    where: { householdId: member.householdId },
    include: { category: true },
    orderBy: { date: "asc" },
  });
  const rows: SpendingReportRow[] = expenses.map((row) => ({
    amount: row.amount,
    date: row.date,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    excludeFromSpending: row.category.excludeFromSpending,
    isCardPayoff: row.isCardPayoff,
  }));
  const currency = member.household.booksCurrency || member.household.currency;
  return <LitewebCategoryReport rows={rows} currency={currency} />;
}
