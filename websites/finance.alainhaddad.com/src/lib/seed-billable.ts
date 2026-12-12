import { DEFAULT_BILLABLE } from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";

export { DEFAULT_BILLABLE };

export async function seedBillableCategories(householdId: string) {
  for (const row of DEFAULT_BILLABLE) {
    await prisma.billableCategory.upsert({
      where: { householdId_name: { householdId, name: row.name } },
      create: {
        householdId,
        name: row.name,
        defaultPrice: row.defaultPrice,
      },
      update: {},
    });
  }
}
