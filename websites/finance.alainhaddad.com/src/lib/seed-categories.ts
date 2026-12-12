import {
  BUSINESS_CATEGORY_NAMES,
  FAMILY_CATEGORY_NAMES,
  SAVINGS_CATEGORY_NAME,
} from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";

export { SAVINGS_CATEGORY_NAME };

export async function seedHouseholdCategories(householdId: string) {
  for (const name of FAMILY_CATEGORY_NAMES) {
    await prisma.category.upsert({
      where: { householdId_name: { householdId, name } },
      create: {
        householdId,
        name,
        kind: "FAMILY",
        requiresBusiness: false,
      },
      update: {},
    });
  }
  for (const name of BUSINESS_CATEGORY_NAMES) {
    await prisma.category.upsert({
      where: { householdId_name: { householdId, name } },
      create: {
        householdId,
        name,
        kind: "BUSINESS",
        requiresBusiness: true,
      },
      update: {},
    });
  }
  await ensureSavingsCategory(householdId);
}

/** Transfer category for savings deposits/withdrawals; excluded from spending reports. */
export async function ensureSavingsCategory(householdId: string) {
  return prisma.category.upsert({
    where: { householdId_name: { householdId, name: SAVINGS_CATEGORY_NAME } },
    create: {
      householdId,
      name: SAVINGS_CATEGORY_NAME,
      kind: "TRANSFER",
      requiresBusiness: false,
      excludeFromSpending: true,
    },
    update: {
      kind: "TRANSFER",
      excludeFromSpending: true,
    },
  });
}
