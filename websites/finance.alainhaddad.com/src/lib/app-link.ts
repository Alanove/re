import { PAIRING_TTL_MS, encodePairingPayload, randomSecret, sha256Hex } from "@/vendor/family-finance/index.js";
import type { HouseholdSnapshot } from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";

const pairAttempts = new Map<string, number[]>();

export function appOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3100";
  return new URL(configured).origin;
}

export async function issuePairingCode(input: { householdId: string; userId: string }) {
  const code = randomSecret();
  const codeHash = await sha256Hex(code);
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS);
  await prisma.appPairingCode.create({
    data: {
      householdId: input.householdId,
      userId: input.userId,
      codeHash,
      expiresAt,
    },
  });
  return {
    payload: encodePairingPayload({ origin: appOrigin(), code }),
    expiresAt,
  };
}

export function allowPairAttempt(key: string): boolean {
  const now = Date.now();
  const recent = (pairAttempts.get(key) ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 10) {
    pairAttempts.set(key, recent);
    return false;
  }
  recent.push(now);
  pairAttempts.set(key, recent);
  return true;
}

export async function redeemPairingCode(code: string) {
  const codeHash = await sha256Hex(code);
  const pairing = await prisma.appPairingCode.findUnique({ where: { codeHash } });
  if (!pairing || pairing.usedAt || pairing.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  const token = randomSecret();
  const tokenHash = await sha256Hex(token);
  await prisma.$transaction([
    prisma.appPairingCode.update({ where: { id: pairing.id }, data: { usedAt: new Date() } }),
    prisma.appDevice.create({
      data: {
        householdId: pairing.householdId,
        userId: pairing.userId,
        tokenHash,
        label: "Phone",
      },
    }),
  ]);
  return { token, householdId: pairing.householdId, userId: pairing.userId };
}

export async function householdForToken(token: string): Promise<HouseholdSnapshot | null> {
  const tokenHash = await sha256Hex(token);
  const device = await prisma.appDevice.findUnique({ where: { tokenHash } });
  if (!device || device.revokedAt) return null;
  await prisma.appDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } });
  return snapshotForHousehold(device.householdId, device.userId);
}

export async function snapshotForHousehold(householdId: string, userId: string): Promise<HouseholdSnapshot | null> {
  const household = await prisma.household.findUnique({ where: { id: householdId } });
  const member = await prisma.member.findFirst({
    where: { householdId, userId },
    include: { user: true },
  });
  if (!household || !member) return null;
  const [categories, billable, place] = await Promise.all([
    prisma.category.findMany({ where: { householdId }, orderBy: { name: "asc" } }),
    prisma.billableCategory.findMany({ where: { householdId }, orderBy: { name: "asc" } }),
    prisma.moneyPlace.findFirst({ where: { memberId: member.id } }),
  ]);
  return {
    household: {
      id: household.id,
      name: household.name,
      currency: household.currency,
      booksCurrency: household.booksCurrency,
      displayCurrency: household.displayCurrency,
      entryCurrency: household.entryCurrency,
      invoiceTaxBps: household.invoiceTaxBps,
      invoiceBrandName: household.invoiceBrandName,
    },
    owner: {
      userId: member.userId,
      memberId: member.id,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
    },
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      requiresBusiness: row.requiresBusiness,
      excludeFromSpending: row.excludeFromSpending,
    })),
    billableCategories: billable.map((row) => ({
      id: row.id,
      name: row.name,
      defaultPrice: row.defaultPrice,
    })),
    ownPlace: place ? { id: place.id, name: place.name, kind: place.kind } : null,
  };
}

export function bearerToken(header: string | null): string {
  if (!header?.startsWith("Bearer ")) return "";
  return header.slice("Bearer ".length).trim();
}
