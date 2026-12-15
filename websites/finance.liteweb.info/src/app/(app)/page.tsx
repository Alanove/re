import { PayslipSettle } from "@/components/payslip-settle";
import { snapshotForHousehold } from "@/lib/app-link";
import { unpaidPayslipPrompts } from "@/lib/payslip-home";
import { requireMember } from "@/lib/session";
import { HouseholdHome } from "@/vendor/family-finance/react/index.js";

export default async function HomePage() {
  const { member } = await requireMember();
  const [snapshot, prompts] = await Promise.all([
    snapshotForHousehold(member.householdId, member.userId),
    unpaidPayslipPrompts(member.householdId),
  ]);
  if (!snapshot) return null;
  return (
    <>
      <HouseholdHome snapshot={snapshot} sourceLabel="finance.liteweb.info" />
      <PayslipSettle prompts={prompts} />
    </>
  );
}
