"use client";

import { useEffect, useState } from "react";
import type { BooksWithActions } from "../connectors.js";
import type { HomeView } from "../home.js";
import { canAddIncome, canManageDebts, type Role } from "../roles.js";
import { AddSheet } from "./add-sheet.js";
import { MarkPayslipSheet } from "./mark-payslip-sheet.js";
import { HomeScreen } from "./home-screen.js";
import { AppShell } from "./shell.js";
import {
  ActivityScreen,
  BillsScreen,
  BusinessesScreen,
  CardsScreen,
  CategoriesScreen,
  CustomersScreen,
  DebtsScreen,
  ForecastsScreen,
  InvoicesScreen,
  LoansScreen,
  MoneyScreen,
  PricesScreen,
  RenewalsScreen,
  ReportsScreen,
  SettingsScreen,
  SettledScreen,
} from "./section-screens.js";

function pathOf(route: string): string {
  const path = route.split(/[?#]/)[0] || "/";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

export function FinanceWorkspace({
  books,
  role = "OWNER",
  displayName = "You",
  onAdd,
  onLock,
}: {
  books: BooksWithActions;
  role?: Role;
  displayName?: string;
  onAdd?: () => void;
  onLock?: () => void;
}) {
  const [route, setRoute] = useState("/");
  const [home, setHome] = useState<HomeView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [opened, setOpened] = useState(0);
  const [payslipId, setPayslipId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPending(true);
    books
      .home()
      .then((view) => {
        if (cancelled) return;
        setHome(view);
        setOpened((value) => value + 1);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not open the books.");
      })
      .finally(() => {
        if (!cancelled) setPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [books, attempt]);

  useEffect(() => {
    const path = pathOf(route);
    if (opened === 0 || (!path.startsWith("/activity") && !path.startsWith("/reports"))) return;
    let cancelled = false;
    books
      .activity()
      .then((rows) => {
        if (cancelled) return;
        setHome((current) => (current ? { ...current, activity: rows } : current));
      })
      .catch(() => {
        /* Home already includes a short activity list. */
      });
    if (path.startsWith("/reports")) {
      books
        .spending()
        .then((rows) => {
          if (cancelled) return;
          setHome((current) => (current ? { ...current, spending: rows } : current));
        })
        .catch(() => {
          /* Reports can still show the latest activity list. */
        });
      books
        .income()
        .then((rows) => {
          if (cancelled) return;
          setHome((current) => (current ? { ...current, income: rows } : current));
        })
        .catch(() => {
          /* Reports can still show the latest activity list. */
        });
    }
    return () => {
      cancelled = true;
    };
  }, [books, route, opened]);

  function openAddSheet() {
    setAddKey((value) => value + 1);
    setAddOpen(true);
  }

  async function submitAdd(action: string, fields: string) {
    setNotice(null);
    const result = await books.runAction(action, fields);
    if (!result.ok) return result;
    setError(null);
    if (result.message) setNotice(result.message);
    try {
      setHome(await books.refreshHome());
      setAttempt((value) => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not refresh the books.");
    }
    return result;
  }

  async function runAction(action: string, id?: string) {
    if (action === "sign-out" || action === "lock") {
      onLock?.();
      return;
    }
    if (action === "add") {
      openAddSheet();
      return;
    }
    if (action === "record-payslip" || action === "mark-payslip") {
      const item = home?.settle.find((row) => row.id === id);
      if (!item?.payslip) {
        setError("This salary is not ready to record. Refresh and try again.");
        return;
      }
      setError(null);
      setPayslipId(item.id);
      return;
    }
    setNotice(null);
    const result = await books.runAction(action, id);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    if (result.message) setNotice(result.message);
    try {
      setHome(await books.refreshHome());
      setAttempt((value) => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not refresh the books.");
    }
  }

  const add = () => {
    onAdd?.();
    openAddSheet();
  };
  const profile = {
    displayName,
    role,
    householdName: home?.householdName ?? "Family Finance",
  };

  return (
    <AppShell route={route} onNavigate={setRoute} onAdd={add} onLock={onLock} role={role} userProfile={profile}>
      {home ? (
        <div className="space-y-4">
          {error ? <p className="rounded-2xl border border-short/30 bg-card p-3 text-sm text-short-text">{error}</p> : null}
          {notice ? <p className="rounded-2xl border border-line bg-card p-3 text-sm text-muted">{notice}</p> : null}
          <WorkspaceScreen
            route={route}
            home={home}
            displayName={displayName}
            onNavigate={setRoute}
            onAction={(action, id) => void runAction(action, id)}
          />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-short/30 bg-card p-4">
          <p className="text-sm text-short-text">{error}</p>
          <button
            type="button"
            className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-on-ink"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted" aria-busy={pending}>
          Opening the books…
        </p>
      )}
      <MarkPayslipSheet
        key={payslipId ?? "payslip"}
        open={Boolean(payslipId)}
        settleId={payslipId ?? ""}
        prompt={home?.settle.find((row) => row.id === payslipId)?.payslip ?? null}
        onClose={() => setPayslipId(null)}
        onSubmit={async (payload) => {
          const result = await books.runAction("mark-payslip", payload);
          if (!result.ok) return result;
          setPayslipId(null);
          setError(null);
          if (result.message) setNotice(result.message);
          try {
            setHome(await books.refreshHome());
            setAttempt((value) => value + 1);
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Could not refresh the books.");
          }
          return result;
        }}
      />
      <AddSheet
        key={addKey}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSubmit={submitAdd}
        currency={home?.currency ?? "USD"}
        places={(home?.places ?? []).map((place) => ({ id: place.id, name: place.name }))}
        categories={(home?.categories ?? []).map((category) => ({ id: category.id, name: category.name }))}
        debts={(home?.debts ?? []).map((debt) => ({ id: debt.id, person: debt.person }))}
        canIncome={canAddIncome(role)}
        canDebt={canManageDebts(role)}
      />
    </AppShell>
  );
}

function WorkspaceScreen({
  route,
  home,
  displayName,
  onNavigate,
  onAction,
}: {
  route: string;
  home: HomeView;
  displayName: string;
  onNavigate: (route: string) => void;
  onAction: (action: string, id?: string) => void;
}) {
  const path = pathOf(route);
  const shared = { home, route, onNavigate, onAction };
  if (path === "/") return <HomeScreen home={home} onNavigate={onNavigate} onAction={onAction} />;
  if (path.startsWith("/activity")) return <ActivityScreen {...shared} />;
  if (path.startsWith("/plan/loans")) return <LoansScreen {...shared} />;
  if (path.startsWith("/plan/debts")) return <DebtsScreen {...shared} />;
  if (path.startsWith("/plan/cards")) return <CardsScreen {...shared} />;
  if (path.startsWith("/plan/forecasts")) return <ForecastsScreen {...shared} />;
  if (path.startsWith("/plan/businesses")) return <BusinessesScreen {...shared} />;
  if (path.startsWith("/plan/categories")) return <CategoriesScreen {...shared} />;
  if (path.startsWith("/plan")) return <BillsScreen {...shared} />;
  if (path.startsWith("/money") || path.startsWith("/savings")) return <MoneyScreen {...shared} />;
  if (path.startsWith("/work/renewals")) return <RenewalsScreen {...shared} />;
  if (path.startsWith("/work/customers")) return <CustomersScreen {...shared} />;
  if (path.startsWith("/work/settled")) return <SettledScreen {...shared} />;
  if (path.startsWith("/work/prices")) return <PricesScreen {...shared} />;
  if (path.startsWith("/work")) return <InvoicesScreen {...shared} />;
  if (path.startsWith("/reports")) return <ReportsScreen {...shared} />;
  if (path.startsWith("/settings")) return <SettingsScreen {...shared} displayName={displayName} />;
  return <HomeScreen home={home} onNavigate={onNavigate} onAction={onAction} />;
}
