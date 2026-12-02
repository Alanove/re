import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toMinorUnits } from "@/lib/money";
import { isAdultRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import {
  resolveActivityDateRange,
  type ActivityDateRangeId,
} from "@/lib/utils";

const filters = ["all", "salary", "freelance", "other", "card", "business"] as const;
type Filter = (typeof filters)[number];

const rangeIds: ActivityDateRangeId[] = [
  "this_week",
  "this_month",
  "past_week",
  "past_month",
  "last_3_months",
  "this_year",
  "last_year",
  "custom",
];

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(request: Request) {
  const { member } = await requireMember();
  const url = new URL(request.url);
  const filter = (filters.includes(url.searchParams.get("filter") as Filter)
    ? url.searchParams.get("filter")
    : "all") as Filter;
  const range = (rangeIds.includes(url.searchParams.get("range") as ActivityDateRangeId)
    ? url.searchParams.get("range")
    : "this_month") as ActivityDateRangeId;
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const min = url.searchParams.get("min") ?? "";
  const max = url.searchParams.get("max") ?? "";
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const category = url.searchParams.get("category") ?? "";
  const memberFilter = url.searchParams.get("member") ?? "";
  const placeFilter = (url.searchParams.get("place") ?? "").trim();
  const cardFilter = (url.searchParams.get("card") ?? "").trim();
  const { start, end } = resolveActivityDateRange(range, { from, to });
  const childOnly = !isAdultRole(member.role);

  let minMinor: number | null = null;
  let maxMinor: number | null = null;
  try {
    if (min) minMinor = toMinorUnits(min);
  } catch {
    minMinor = null;
  }
  try {
    if (max) maxMinor = toMinorUnits(max);
  } catch {
    maxMinor = null;
  }

  const activePlace = !childOnly && placeFilter ? placeFilter : "";
  const activeCard = !childOnly && !activePlace && cardFilter ? cardFilter : "";

  const incomeFilter =
    activeCard
      ? { id: "__none__" }
      : filter === "salary"
        ? { kind: "SALARY" as const }
        : filter === "freelance"
          ? { kind: "FREELANCE" as const }
          : filter === "other"
            ? { kind: "OTHER" as const }
            : filter === "card" || filter === "business"
              ? { id: "__none__" }
              : {};

  const [incomes, expenses, transfers, savingsMoves] = await Promise.all([
    childOnly || activeCard
      ? Promise.resolve([])
      : prisma.income.findMany({
          where: {
            householdId: member.householdId,
            date: { gte: start, lt: end },
            ...incomeFilter,
            ...(activePlace ? { moneyPlaceId: activePlace } : {}),
            ...(memberFilter ? { memberId: memberFilter } : {}),
            ...(minMinor !== null ? { amount: { gte: minMinor } } : {}),
          },
          include: { member: true, customer: true, moneyPlace: true },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        }),
    prisma.expense.findMany({
      where: {
        householdId: member.householdId,
        date: { gte: start, lt: end },
        ...(childOnly ? { memberId: member.id } : memberFilter ? { memberId: memberFilter } : {}),
        ...(activePlace ? { moneyPlaceId: activePlace } : {}),
        ...(activeCard ? { creditCardId: activeCard } : {}),
        ...(category ? { categoryId: category } : {}),
        ...(filter === "card" ? { funding: "CARD" } : {}),
        ...(filter === "business"
          ? { OR: [{ businessId: { not: null } }, { category: { kind: "BUSINESS" } }] }
          : {}),
        ...(filter === "salary" || filter === "freelance" || filter === "other"
          ? { id: "__none__" }
          : {}),
        ...(minMinor !== null ? { amount: { gte: minMinor } } : {}),
      },
      include: { category: true, member: true, business: true, moneyPlace: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    childOnly || activeCard || filter !== "all" || category
      ? Promise.resolve([])
      : prisma.moneyTransfer.findMany({
          where: {
            householdId: member.householdId,
            date: { gte: start, lt: end },
            ...(activePlace
              ? { OR: [{ fromPlaceId: activePlace }, { toPlaceId: activePlace }] }
              : {}),
            ...(memberFilter ? { memberId: memberFilter } : {}),
          },
          include: { fromPlace: true, toPlace: true, member: true },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        }),
    childOnly || activeCard || filter !== "all" || category
      ? Promise.resolve([])
      : prisma.savingsMove.findMany({
          where: {
            householdId: member.householdId,
            date: { gte: start, lt: end },
            ...(activePlace ? { placeId: activePlace } : {}),
            ...(memberFilter ? { memberId: memberFilter } : {}),
          },
          include: { place: true, savingsAccount: true, member: true },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        }),
  ]);

  const amountOk = (amount: number) => {
    if (minMinor !== null && amount < minMinor) return false;
    if (maxMinor !== null && amount > maxMinor) return false;
    return true;
  };

  const matchesQ = (...parts: Array<string | null | undefined>) => {
    if (!q) return true;
    return parts.some((part) => part?.toLowerCase().includes(q));
  };

  const records: { date: string; line: string }[] = [
    ...incomes
      .filter((row) => amountOk(row.amount))
      .filter((row) =>
        matchesQ(
          row.description,
          row.kind,
          row.customer?.name,
          row.moneyPlace?.name,
          row.member.displayName
        )
      )
      .map((row) => ({
        date: row.date,
        line: [
          row.date,
          "income",
          csvEscape(row.description || row.kind.toLowerCase()),
          "",
          csvEscape(row.moneyPlace?.name ?? ""),
          csvEscape(row.member.displayName),
          (row.amount / 100).toFixed(2),
          "",
          row.placeBalanceAfter != null ? (row.placeBalanceAfter / 100).toFixed(2) : "",
        ].join(","),
      })),
    ...expenses
      .filter((row) => amountOk(row.amount))
      .filter((row) =>
        matchesQ(
          row.description,
          row.category.name,
          row.moneyPlace?.name,
          row.business?.name,
          row.member.displayName
        )
      )
      .map((row) => ({
        date: row.date,
        line: [
          row.date,
          "expense",
          csvEscape(row.description || row.category.name),
          csvEscape(row.category.name),
          csvEscape(row.moneyPlace?.name ?? ""),
          csvEscape(row.member.displayName),
          (-row.amount / 100).toFixed(2),
          row.funding,
          row.placeBalanceAfter != null ? (row.placeBalanceAfter / 100).toFixed(2) : "",
        ].join(","),
      })),
    ...transfers
      .filter((row) => amountOk(row.amount))
      .filter((row) => matchesQ(row.note, row.fromPlace.name, row.toPlace.name))
      .map((row) => {
        const isOut = !activePlace || row.fromPlaceId === activePlace;
        const balanceAfter = activePlace
          ? isOut
            ? row.fromPlaceBalanceAfter
            : row.toPlaceBalanceAfter
          : row.householdCashAfter;
        return {
          date: row.date,
          line: [
            row.date,
            "transfer",
            csvEscape(`${row.fromPlace.name} -> ${row.toPlace.name}${row.note ? ` (${row.note})` : ""}`),
            "",
            csvEscape(activePlace ? (isOut ? row.fromPlace.name : row.toPlace.name) : row.fromPlace.name),
            csvEscape(row.member.displayName),
            ((isOut ? -row.amount : row.amount) / 100).toFixed(2),
            "TRANSFER",
            balanceAfter != null ? (balanceAfter / 100).toFixed(2) : "",
          ].join(","),
        };
      }),
    ...savingsMoves
      .filter((row) => amountOk(row.booksAmount))
      .filter((row) => matchesQ(row.note, row.place.name, row.savingsAccount.name))
      .map((row) => {
        const intoSavings = row.direction === "TO_SAVINGS";
        return {
          date: row.date,
          line: [
            row.date,
            "savings",
            csvEscape(
              intoSavings
                ? `To ${row.savingsAccount.name}`
                : `From ${row.savingsAccount.name}`
            ),
            "",
            csvEscape(row.place.name),
            csvEscape(row.member.displayName),
            ((intoSavings ? -row.booksAmount : row.booksAmount) / 100).toFixed(2),
            row.direction,
            row.placeBalanceAfter != null ? (row.placeBalanceAfter / 100).toFixed(2) : "",
          ].join(","),
        };
      }),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const lines = [
    "date,type,label,category,account,member,amount,funding,balance_after",
    ...records.map((r) => r.line),
  ];

  return new NextResponse(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="activity-${start}.csv"`,
    },
  });
}
