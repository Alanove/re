"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BriefcaseBusiness,
  CalendarRange,
  ChartColumn,
  Home,
  LayoutGrid,
  List,
  Plus,
  Settings,
  User,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "./cn.js";
import type { Role } from "../roles.js";
import {
  canAccessPlan,
  canAccessReports,
  canAccessSavings,
  canAccessWork,
} from "../roles.js";
import { ThemeToggle } from "./theme-toggle.js";

const tabs: {
  href: string;
  label: string;
  icon: LucideIcon;
  show: (role: Role) => boolean;
}[] = [
  { href: "/", label: "Home", icon: Home, show: () => true },
  { href: "/activity", label: "Activity", icon: List, show: () => true },
  { href: "/plan", label: "Plan", icon: CalendarRange, show: canAccessPlan },
  { href: "/money", label: "Money", icon: Wallet, show: canAccessSavings },
  { href: "/work", label: "Work", icon: BriefcaseBusiness, show: canAccessWork },
  { href: "/reports", label: "Reports", icon: ChartColumn, show: canAccessReports },
];

export type ShellProfile = {
  displayName: string;
  role: string;
  householdName: string;
};

function pathOf(route: string): string {
  const path = route.split(/[?#]/)[0] || "/";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

function matches(path: string, href: string): boolean {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function NavButton({
  href,
  label,
  icon: Icon,
  active,
  layout,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  layout: "side" | "bottom";
  onNavigate: (route: string) => void;
}) {
  if (layout === "side") {
    return (
      <button
        type="button"
        onClick={() => onNavigate(href)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active ? "bg-ink text-on-ink shadow-sm" : "text-muted hover:bg-card hover:text-ink"
        )}
      >
        <Icon className={cn("h-5 w-5 shrink-0", active && "stroke-[2.25]")} />
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onNavigate(href)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors",
        active ? "text-ink" : "text-muted"
      )}
    >
      <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
      {label}
    </button>
  );
}

function MenuButton({
  href,
  label,
  icon: Icon,
  wide,
  onPick,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  wide?: boolean;
  onPick: (route: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(href)}
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-left text-sm font-medium text-ink shadow-card",
        wide && "col-span-2"
      )}
    >
      <Icon className="h-5 w-5 text-muted" />
      {label}
    </button>
  );
}

export function AppShell({
  route,
  onNavigate,
  onAdd,
  onLock,
  role,
  userProfile,
  children,
}: {
  route: string;
  onNavigate: (route: string) => void;
  onAdd: () => void;
  onLock?: () => void;
  role: Role;
  userProfile: ShellProfile;
  children: ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const path = pathOf(route);
  const visible = tabs.filter((tab) => tab.show(role));
  const settingsActive = matches(path, "/settings");
  const isMoreActive =
    matches(path, "/plan") ||
    matches(path, "/money") ||
    matches(path, "/savings") ||
    matches(path, "/reports") ||
    settingsActive;
  const initials = initialsFrom(userProfile.displayName);
  const hasAdultSections = canAccessWork(role) || canAccessPlan(role);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  function pick(next: string) {
    setMoreOpen(false);
    onNavigate(next);
  }

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <div className="mx-auto flex min-h-dvh w-full">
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
            {visible.map((tab) => (
              <NavButton
                key={tab.href}
                href={tab.href}
                label={tab.label}
                icon={tab.icon}
                active={matches(path, tab.href)}
                layout="side"
                onNavigate={onNavigate}
              />
            ))}
            <div className="mt-3">
              <button
                type="button"
                onClick={onAdd}
                aria-label="Add"
                className="inline-flex h-11 w-full items-center justify-start gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90"
              >
                <Plus className="h-5 w-5" />
                Add
              </button>
            </div>
          </nav>
          <div className="mt-auto space-y-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => onNavigate("/settings/profile")}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                settingsActive ? "bg-ink text-on-ink" : "text-ink hover:bg-surface"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  settingsActive ? "bg-on-ink/20 text-on-ink" : "border border-line bg-surface text-ink"
                )}
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight">{userProfile.displayName}</p>
                <p className={cn("truncate text-[11px]", settingsActive ? "text-on-ink/75" : "text-muted")}>
                  Profile & settings
                </p>
              </div>
              <Settings className="h-4 w-4 shrink-0 opacity-70" />
            </button>
            <div className="px-1">
              <ThemeToggle className="w-full justify-between" />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-card/95 px-4 py-2.5 backdrop-blur lg:hidden">
            <button type="button" onClick={() => onNavigate("/")} className="min-w-0 text-left">
              <p className="truncate text-sm font-semibold text-ink">{userProfile.householdName}</p>
            </button>
            <div className="flex items-center gap-2">
              {onLock ? (
                <button
                  type="button"
                  onClick={onLock}
                  className="inline-flex h-9 items-center justify-center rounded-xl border border-line bg-card px-3 text-xs font-medium text-ink"
                >
                  Lock
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onNavigate("/settings/profile")}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition",
                  settingsActive ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink"
                )}
                aria-label="Profile and settings"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink/10 text-[10px] font-semibold">
                  {initials}
                </span>
                <span className="max-w-[7rem] truncate">{userProfile.displayName}</span>
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(7rem+var(--safe-bottom,0px))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
            {children}
          </main>

          <nav className="ff-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur lg:hidden">
            <div className="mx-auto flex w-full max-w-lg items-end justify-between gap-1 px-2 pt-1.5">
              <NavButton
                href="/"
                label="Home"
                icon={Home}
                active={path === "/"}
                layout="bottom"
                onNavigate={onNavigate}
              />
              <NavButton
                href="/activity"
                label="Activity"
                icon={List}
                active={matches(path, "/activity")}
                layout="bottom"
                onNavigate={onNavigate}
              />
              <div className="flex flex-1 justify-center">
                <button
                  type="button"
                  onClick={onAdd}
                  aria-label="Add"
                  className="-mt-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ink text-on-ink shadow-lg"
                >
                  <Plus className="h-6 w-6" />
                </button>
              </div>
              {canAccessWork(role) ? (
                <NavButton
                  href="/work/invoices"
                  label="Work"
                  icon={BriefcaseBusiness}
                  active={matches(path, "/work")}
                  layout="bottom"
                  onNavigate={onNavigate}
                />
              ) : (
                <NavButton
                  href="/settings/profile"
                  label="Profile"
                  icon={User}
                  active={settingsActive}
                  layout="bottom"
                  onNavigate={onNavigate}
                />
              )}
              {hasAdultSections ? (
                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  className={cn(
                    "flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors",
                    isMoreActive ? "text-ink" : "text-muted"
                  )}
                  aria-expanded={moreOpen}
                  aria-haspopup="dialog"
                >
                  <LayoutGrid className={cn("h-5 w-5", isMoreActive && "stroke-[2.25]")} />
                  More
                </button>
              ) : null}
            </div>
          </nav>
        </div>
      </div>

      {moreOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ff-more-title"
            className="absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
          >
            <button
              type="button"
              className="absolute right-4 top-4 rounded-full p-1 text-muted hover:bg-card"
              onClick={() => setMoreOpen(false)}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mb-4 flex flex-col gap-1 pr-8">
              <h2 id="ff-more-title" className="text-lg font-semibold text-ink">
                Menu
              </h2>
              <p className="text-sm text-muted">Jump to any section of {userProfile.householdName}.</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {canAccessPlan(role) ? (
                <>
                  <MenuButton href="/plan/bills" label="Bills & Plan" icon={CalendarRange} onPick={pick} />
                  <MenuButton href="/plan/loans" label="Loans & Debts" icon={CalendarRange} onPick={pick} />
                </>
              ) : null}
              {canAccessSavings(role) ? (
                <MenuButton href="/money" label="Money & Savings" icon={Wallet} onPick={pick} />
              ) : null}
              {canAccessReports(role) ? (
                <MenuButton href="/reports" label="Reports" icon={ChartColumn} onPick={pick} />
              ) : null}
              <MenuButton href="/settings/profile" label="Profile & Settings" icon={Settings} wide onPick={pick} />
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <ThemeToggle className="w-full justify-between" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
