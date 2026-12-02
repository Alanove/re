import { createInviteAction } from "@/app/actions/auth";
import { InviteForm } from "@/components/invite-form";
import {
  HouseholdSettingsForm,
  MemberCard,
  RevokeInviteButton,
} from "@/components/profile-forms";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/session";

export default async function SettingsHouseholdPage() {
  const { member } = await requireMember();
  const isOwner = member.role === "OWNER";

  const [members, pendingInvites] = await Promise.all([
    prisma.member.findMany({
      where: { householdId: member.householdId },
      include: { user: true },
      orderBy: { displayName: "asc" },
    }),
    isOwner
      ? prisma.invite.findMany({
          where: {
            householdId: member.householdId,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Household</h1>
        <p className="text-sm text-muted">
          {member.household.name} · {member.household.booksCurrency || member.household.currency} ·
          tax {(member.household.invoiceTaxBps / 100).toFixed(2)}%
        </p>
      </header>

      {isOwner && (
        <HouseholdSettingsForm
          name={member.household.name}
          invoiceTaxBps={member.household.invoiceTaxBps}
        />
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Members ({members.length})
        </h2>
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {members.map((row) => (
            <MemberCard
              key={row.id}
              isOwner={isOwner}
              isSelf={row.id === member.id}
              member={{
                id: row.id,
                displayName: row.displayName,
                role: row.role,
                email: row.user.email,
              }}
            />
          ))}
        </div>
      </section>

      {isOwner && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Invite someone
          </h2>
          <InviteForm action={createInviteAction} />
          {pendingInvites.length > 0 && (
            <div className="max-w-lg space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Pending invites
              </p>
              {pendingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-ink">
                      {invite.email || "Anyone with link"} · {invite.role.toLowerCase()}
                    </p>
                    <p className="text-xs text-muted">
                      Expires {invite.expiresAt.toISOString().slice(0, 10)}
                    </p>
                  </div>
                  <RevokeInviteButton inviteId={invite.id} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
