"use server";

import { revalidatePath } from "next/cache";
import { recordPayslipReceived, type PayslipRecordResult } from "@/lib/payslip-record";
import { isAdultRole, type Role } from "@/lib/roles";
import { requireMember } from "@/lib/session";

export async function markPayslipFromSite(input: {
  templateId: string;
  month: string;
  lines: Record<string, string>;
}): Promise<PayslipRecordResult> {
  const { member } = await requireMember();
  const role: Role = member.role === "CHILD" || member.role === "ADULT" ? member.role : "OWNER";
  if (!isAdultRole(role)) {
    return { ok: false, error: "Only adults can change the household books." };
  }
  const result = await recordPayslipReceived({
    tenantId: member.household.tenantId,
    householdId: member.householdId,
    memberId: member.id,
    templateId: input.templateId,
    month: input.month,
    lineAmounts: input.lines,
  });
  if (result.ok) revalidatePath("/");
  return result;
}
