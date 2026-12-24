import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { canAccessReports, type Role } from "@/lib/roles";
import { requireMember } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { member } = await requireMember();
  const role: Role = member.role === "CHILD" || member.role === "ADULT" ? member.role : "OWNER";
  return (
    <div>
      <header className="ff-dock" style={{ position: "sticky", top: 0, display: "flex", gap: "1rem", alignItems: "center", padding: "0.75rem 1rem", background: "#fff", borderBottom: "1px solid #e2e5eb" }}>
        <strong style={{ flex: 1 }}>{member.household.name}</strong>
        <Link href="/">Home</Link>
        {canAccessReports(role) ? <Link href="/reports">Reports</Link> : null}
        <Link href="/settings/app">Connect an app</Link>
        <form action={signOutAction}>
          <button className="ff-btn secondary" type="submit" style={{ minHeight: 40 }}>
            Sign out
          </button>
        </form>
      </header>
      {children}
    </div>
  );
}
