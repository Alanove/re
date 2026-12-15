import { NextRequest, NextResponse } from "next/server";
import { bearerToken, householdForToken } from "@/lib/app-link";
import { unpaidPayslipPrompts } from "@/lib/payslip-home";
import { homeFromSnapshot } from "@/vendor/family-finance/index.js";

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
  if (!token) return withCors(NextResponse.json({ error: "Sign in again." }, { status: 401 }));
  const snapshot = await householdForToken(token);
  if (!snapshot) return withCors(NextResponse.json({ error: "This sign-in is no longer valid." }, { status: 401 }));
  const home = homeFromSnapshot(snapshot);
  const prompts = await unpaidPayslipPrompts(snapshot.household.id);
  home.settle = prompts.map((prompt) => ({
    id: `payslip-${prompt.templateId}-${prompt.month}`,
    label: `${prompt.name} · ${prompt.month}`,
    detail: prompt.salaryCurrency,
    amount: null,
    payslip: {
      templateId: prompt.templateId,
      month: prompt.month,
      salaryCurrency: prompt.salaryCurrency,
      lines: prompt.lines,
    },
  }));
  return withCors(NextResponse.json({ home }));
}
