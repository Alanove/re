import { changePasswordAction, signOutAction } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/components/change-password-form";
import { InstallAppSettings } from "@/components/install-app-settings";
import { ProfileForm } from "@/components/profile-forms";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/session";

export default async function SettingsProfilePage() {
  const { session, member } = await requireMember();

  const ownPlace = await prisma.moneyPlace.findFirst({
    where: { memberId: member.id, householdId: member.householdId, archivedAt: null },
    select: { name: true },
  });

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted">
          Manage your name, email, password, and app preferences.
        </p>
      </header>

      <ProfileForm
        displayName={member.displayName}
        email={session.user.email}
        ownPlaceName={ownPlace?.name ?? null}
      />

      <section id="password" className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Password & security
          </h2>
          <p className="mt-1 text-sm text-muted">
            Changing your password signs out other devices.
          </p>
        </div>
        <ChangePasswordForm action={changePasswordAction} />
      </section>

      <section className="max-w-lg space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Appearance & app
        </h2>
        <div className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
          <div>
            <p className="font-medium">Theme</p>
            <p className="mt-0.5 text-sm text-muted">Light, dark, or match your device.</p>
          </div>
          <ThemeToggle />
        </div>
        <InstallAppSettings />
      </section>

      <section className="max-w-lg border-t border-line pt-6">
        <form action={signOutAction}>
          <Button type="submit" variant="secondary">
            Sign out
          </Button>
        </form>
      </section>
    </div>
  );
}
