import { NextRequest, NextResponse } from "next/server";
import { bearerToken, householdForToken } from "@/lib/app-link";
import { prisma } from "@/lib/db";

function withCors(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  return response;
}

export function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

type ActivityRow = { id: string; label: string; detail: string; amount: number; positive: boolean };

export async function GET(request: NextRequest) {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) {
    return withCors(NextResponse.json({ error: "Sign in from the phone again." }, { status: 401 }));
  }
  const snapshot = await householdForToken(token);
  if (!snapshot) {
    return withCors(NextResponse.json({ error: "This phone is no longer connected." }, { status: 401 }));
  }

  const householdId = snapshot.household.id;
  const child = snapshot.owner.role === "CHILD";
  const [incomes, expenses] = await Promise.all([
    prisma.income.findMany({
      // No stored customer uses this id, so a child receives no income rows.
      where: child ? { householdId, customerId: "child-hidden" } : { householdId },
      include: { customer: true, moneyPlace: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.expense.findMany({
      where: child ? { householdId, memberId: snapshot.owner.memberId } : { householdId },
      include: { category: true, moneyPlace: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const merged = [
    ...incomes.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.getTime(),
      label:
        row.customer?.name && row.description
          ? `${row.customer.name} · ${row.description}`
          : row.customer?.name || row.description || row.kind.toLowerCase(),
      detail: [row.date, row.moneyPlace?.name].filter(Boolean).join(" · "),
      amount: Number(row.amount),
      positive: true,
    })),
    ...expenses.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.getTime(),
      label: row.description || row.category.name,
      detail: [row.date, row.moneyPlace?.name].filter(Boolean).join(" · "),
      amount: Number(row.amount),
      positive: false,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100);

  const activity: ActivityRow[] = merged.map((row) => ({
    id: row.id,
    label: row.label,
    detail: row.detail,
    amount: row.amount,
    positive: row.positive,
  }));

  const needle = request.nextUrl.searchParams.get("q")?.trim().toLowerCase();
  const rows = needle ? activity.filter((row) => `${row.label} ${row.detail}`.toLowerCase().includes(needle)) : activity;
  return withCors(NextResponse.json({ activity: rows }));
}
