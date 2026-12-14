import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { DEFAULT_BILLABLE, starterCategories } from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "mysql" }),
  emailAndPassword: { enabled: true },
  session: {
    expiresIn: 60 * 60 * 24 * 365,
    updateAge: 60 * 60 * 24 * 7,
  },
  plugins: [nextCookies()],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const tenant = await prisma.tenant.create({
            data: { name: user.name || "Household" },
          });
          const household = await prisma.household.create({
            data: {
              tenantId: tenant.id,
              name: "Our household",
              currency: "USD",
              booksCurrency: "USD",
              displayCurrency: "USD",
              entryCurrency: "USD",
              invoiceTaxBps: 0,
              invoiceBrandName: "Liteweb",
            },
          });
          const member = await prisma.member.create({
            data: {
              tenantId: tenant.id,
              householdId: household.id,
              userId: user.id,
              role: "OWNER",
              displayName: user.name || user.email.split("@")[0] || "Owner",
            },
          });
          await prisma.user.update({ where: { id: user.id }, data: { tenantId: tenant.id } });
          await prisma.account.updateMany({ where: { userId: user.id }, data: { tenantId: tenant.id } });
          for (const category of starterCategories()) {
            await prisma.category.create({
              data: {
                tenantId: tenant.id,
                householdId: household.id,
                name: category.name,
                kind: category.kind,
                requiresBusiness: category.requiresBusiness,
                excludeFromSpending: category.excludeFromSpending,
              },
            });
          }
          for (const row of DEFAULT_BILLABLE) {
            await prisma.billableCategory.create({
              data: {
                tenantId: tenant.id,
                householdId: household.id,
                name: row.name,
                defaultPrice: row.defaultPrice,
              },
            });
          }
          await prisma.moneyPlace.create({
            data: {
              tenantId: tenant.id,
              householdId: household.id,
              memberId: member.id,
              name: member.displayName,
              kind: "OWN",
              openingBalance: 0,
            },
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const owner = await prisma.user.findUnique({ where: { id: session.userId } });
          return { data: { ...session, tenantId: owner?.tenantId ?? null } };
        },
      },
    },
  },
});
