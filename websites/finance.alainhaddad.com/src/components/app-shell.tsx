"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BriefcaseBusiness,
  ChartColumn,
  CalendarRange,
  Home,
  LayoutGrid,
  List,
  Settings,
  User,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/roles";
import {
  canAccessPlan,
  canAccessReports,
  canAccessSavings,
  canAccessWork,
} from "@/lib/roles";
import { AddSheet } from "@/components/add-sheet";
import { InstallPrompt } from "@/components/install-prompt";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const tabs = [
  { href: "/", label: "Home", icon: Home, show: () => true },
  { href: "/activity", label: "Activity", icon: List, show: () => true },
  { href: "/plan", label: "Plan", icon: CalendarRange, show: canAccessPlan },
  { href: "/money", label: "Money", icon: Wallet, show: canAccessSavings },
  { href: "/work", label: "Work", icon: BriefcaseBusiness, show: canAccessWork },
  { href: "/reports", label: "Reports", icon: ChartColumn, show: canAccessReports },
] as const;

type AddContext = {
  categories: { id: string; name: string; requiresBusiness: boolean }[];
  businesses: { id: string; name: string }[];
  cards: { id: string; name: string }[];
  members: { id: string; displayName: string }[];
  debts: { id: string; person: string; remaining: number }[];
  people: string[];
  onlyAdult: boolean;
  currency: string;
  cashAvailable: number;
  customers: { id: string; name: string }[];
  openInvoices: {
    id: string;
    number: string;
    customerId: string;
    remainder: number;
  }[];
  moneyPlaces: { id: string; name: string; balance: number; memberId: string | null }[];
  defaultPlaceId?: string;
};

type UserProfile = {
  displayName: string;
  role: string;
  householdName: string;
};

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  layout,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  layout: "side" | "bottom";
}) {
  if (layout === "side") {
    return (
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
          active ? "bg-ink text-on-ink shadow-sm" : "text-muted hover:bg-card hover:text-ink"
        )}
      >
        <Icon className={cn("h-5 w-5 shrink-0", active && "stroke-[2.25]")} />
        {label}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors",
        active ? "text-ink" : "text-muted"
      )}
    >
      <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
      {label}
    </Link>
  );
}

export function AppShell({
  role,
  userProfile,
  children,
  addContext,
}: {
  role: Role;
  userProfile: UserProfile;
  children: React.ReactNode;
  addContext: AddContext;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const visible = tabs.filter((tab) => tab.show(role));
  const settingsActive = pathname.startsWith("/settings");
  const isMoreActive =
    pathname.startsWith("/plan") ||
    pathname.startsWith("/money") ||
    pathname.startsWith("/reports") ||
    settingsActive;
  const initials = initialsFrom(userProfile.displayName);

  const hasAdultSections = canAccessWork(role) || canAccessPlan(role);

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <ServiceWorkerRegister />
      <InstallPrompt />

      <div className="mx-auto flex min-h-dvh w-full">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-card px-3 py-5 lg:flex">
          <div className="mb-5 px-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Family Finance
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-ink">
              {userProfile.householdName}
            </p>
          </div>
          <nav className="flex flex-1 flex-col gap-1">
            {visible.map((tab) => {
              const active =
                pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href));
              return (
                <NavLink
                  key={tab.href}
                  href={tab.href}
                  label={tab.label}
                  icon={tab.icon}
                  active={active}
                  layout="side"
                />
              );
            })}
            <div className="mt-3">
              <AddSheet role={role} {...addContext} trigger="sidebar" />
            </div>
          </nav>
          <div className="mt-auto space-y-3 border-t border-line pt-4">
            <Link
              href="/settings/profile"
              className={cn(
                "flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors",
                settingsActive
                  ? "bg-ink text-on-ink"
                  : "hover:bg-surface text-ink"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  settingsActive
                    ? "bg-on-ink/20 text-on-ink"
                    : "border border-line bg-surface text-ink"
                )}
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight">
                  {userProfile.displayName}
                </p>
                <p
                  className={cn(
                    "truncate text-[11px]",
                    settingsActive ? "text-on-ink/75" : "text-muted"
                  )}
                >
                  Profile & settings
                </p>
              </div>
              <Settings className="h-4 w-4 shrink-0 opacity-70" />
            </Link>
            <div className="px-1">
              <ThemeToggle className="w-full justify-between" />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Top Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-card/95 px-4 py-2.5 backdrop-blur lg:hidden">
            <Link href="/" className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {userProfile.householdName}
              </p>
            </Link>
            <Link
              href="/settings/profile"
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition",
                settingsActive
                  ? "border-ink bg-ink text-on-ink"
                  : "border-line bg-surface text-ink"
              )}
              aria-label="Profile and settings"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink/10 text-[10px] font-semibold">
                {initials}
              </span>
              <span className="max-w-[7rem] truncate">{userProfile.displayName}</span>
            </Link>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(7rem+var(--safe-bottom,0px))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
            {children}
          </main>

          {/* Streamlined Mobile Bottom Navigation (5 clean slots) */}
          <nav className="ff-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur lg:hidden">
            <div className="mx-auto flex w-full max-w-lg items-end justify-between gap-1 px-2 pt-1.5">
              <NavLink
                href="/"
                label="Home"
                icon={Home}
                active={pathname === "/"}
                layout="bottom"
              />
              <NavLink
                href="/activity"
                label="Activity"
                icon={List}
                active={pathname.startsWith("/activity")}
                layout="bottom"
              />
              <div className="flex flex-1 justify-center">
                <AddSheet role={role} {...addContext} trigger="fab" />
              </div>
              {canAccessWork(role) ? (
                <NavLink
                  href="/work/invoices"
                  label="Work"
                  icon={BriefcaseBusiness}
                  active={pathname.startsWith("/work")}
                  layout="bottom"
                />
              ) : (
                <NavLink
                  href="/settings/profile"
                  label="Profile"
                  icon={User}
                  active={settingsActive}
                  layout="bottom"
                />
              )}

              {hasAdultSections ? (
                <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors",
                        isMoreActive ? "text-ink" : "text-muted"
                      )}
                    >
                      <LayoutGrid className={cn("h-5 w-5", isMoreActive && "stroke-[2.25]")} />
                      More
                    </button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Menu</DialogTitle>
                      <DialogDescription>Jump to any section of {userProfile.householdName}.</DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-2 gap-2.5">
                      {canAccessPlan(role) && (
                        <>
                          <Link
                            href="/plan/bills"
                            onClick={() => setMoreOpen(false)}
                            className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm font-medium text-ink shadow-card"
                          >
                            <CalendarRange className="h-5 w-5 text-muted" />
                            Bills & Plan
                          </Link>
                          <Link
                            href="/plan/loans"
                            onClick={() => setMoreOpen(false)}
                            className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm font-medium text-ink shadow-card"
                          >
                            <CalendarRange className="h-5 w-5 text-muted" />
                            Loans & Debts
                          </Link>
                        </>
                      )}
                      {canAccessSavings(role) && (
                        <Link
                          href="/money"
                          onClick={() => setMoreOpen(false)}
                          className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm font-medium text-ink shadow-card"
                        >
                          <Wallet className="h-5 w-5 text-muted" />
                          Money & Savings
                        </Link>
                      )}
                      {canAccessReports(role) && (
                        <Link
                          href="/reports"
                          onClick={() => setMoreOpen(false)}
                          className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm font-medium text-ink shadow-card"
                        >
                          <ChartColumn className="h-5 w-5 text-muted" />
                          Reports
                        </Link>
                      )}
                      <Link
                        href="/settings/profile"
                        onClick={() => setMoreOpen(false)}
                        className="col-span-2 flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm font-medium text-ink shadow-card"
                      >
                        <Settings className="h-5 w-5 text-muted" />
                        Profile & Settings
                      </Link>
                    </div>
                    <div className="mt-4 border-t border-line pt-4">
                      <ThemeToggle className="w-full justify-between" />
                    </div>
                  </DialogContent>
                </Dialog>
              ) : null}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
