import { HouseholdHome } from "@/vendor/family-finance/react/index.js";
import { snapshotForHousehold } from "@/lib/app-link";
import { requireMember } from "@/lib/session";

export default async function HomePage() {
  const { member } = await requireMember();
  const snapshot = await snapshotForHousehold(member.householdId, member.userId);
  if (!snapshot) return null;
  return <HouseholdHome snapshot={snapshot} sourceLabel="finance.liteweb.info" />;
}
