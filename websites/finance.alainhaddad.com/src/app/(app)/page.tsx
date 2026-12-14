import { SharedHome } from "@/components/shared-home";
import { buildHomeView } from "@/lib/app-dashboard";
import { requireMember } from "@/lib/session";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const { member } = await requireMember();
  const params = searchParams ? await searchParams : {};
  const currency = member.household.booksCurrency || member.household.currency;
  const home = await buildHomeView({
    householdId: member.householdId,
    memberId: member.id,
    householdName: member.household.name,
    role: member.role,
    currency,
  });

  return (
    <div className="space-y-4">
      {params.error ? (
        <p className="rounded-2xl border border-short/30 bg-card p-3 text-sm text-short-text">{params.error}</p>
      ) : null}
      <SharedHome home={home} />
    </div>
  );
}
