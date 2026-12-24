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
  const expenses = await prisma.expense.findMany({
    where: child
      ? { householdId, memberId: snapshot.owner.memberId }
      : { householdId },
    include: { category: true },
    orderBy: { date: "asc" },
  });

  return withCors(
    NextResponse.json({
      spending: expenses.map((row) => ({
        amount: Number(row.amount),
        date: row.date,
        categoryId: row.categoryId,
        categoryName: row.category.name,
        excludeFromSpending: row.category.excludeFromSpending,
        isCardPayoff: row.isCardPayoff,
      })),
    }),
  );
}
