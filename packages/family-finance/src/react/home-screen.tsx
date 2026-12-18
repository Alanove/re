"use client";

import { ArrowRight, CheckCircle2 } from "lucide-react";
import { formatMoney, type HomeView } from "../home.js";
import { cn } from "./cn.js";

export function HomeScreen({
  home,
  onNavigate,
  onAction,
}: {
  home: HomeView;
  onNavigate: (route: string) => void;
  onAction: (action: string, id?: string) => void;
}) {
  const money = (amount: number) => formatMoney(amount, home.currency);

  if (home.safeNote === "Your spending this month.") {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-sm text-muted">Your spending this month</p>
          <p className="tabular mt-2 text-5xl font-semibold tracking-tight text-ink">{money(home.cash)}</p>
        </header>
        <p className="text-sm text-muted">Use Add to record an expense. Activity shows your list.</p>
        <button type="button" className="text-sm font-medium text-ink underline" onClick={() => onNavigate("/activity")}>
          Open activity
        </button>
      </div>
    );
  }

  const cardItems = home.settle.filter((item) => item.detail.startsWith("Card"));
  const owedItems = [
    ...cardItems.map((card) => ({
      id: card.id,
      label: card.label,
      detail: card.detail,
      amount: card.amount ?? 0,
    })),
    ...home.debts.map((debt) => ({
      id: debt.id,
      label: debt.person,
      detail: `Borrowed ${money(debt.borrowed)}`,
      amount: debt.left,
    })),
  ];
  const emptyHint =
    home.settle.length === 0 &&
    home.comingUp.length === 0 &&
    home.invoices.length === 0 &&
    home.cash === 0 &&
    home.owed === 0
      ? "Set currencies and add your payslip"
      : null;

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{home.monthLabel}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("/money")}
          className="text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          Move money →
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-card sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Cash</p>
            <button type="button" onClick={() => onNavigate("/money")} className="text-xs font-medium text-muted underline hover:text-ink">
              Manage
            </button>
          </div>
          <p className="tabular mt-2 text-3xl font-semibold tracking-tight text-ok-text">{money(home.cash)}</p>
          {home.places.length > 0 ? (
            <ul className="mt-3 space-y-1 border-t border-line pt-2.5 text-sm">
              {home.places.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/activity?place=${place.id}`)}
                    className="group -mx-1.5 flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-surface"
                  >
                    <span className={cn("truncate group-hover:underline", place.yours ? "font-medium text-ink" : "text-muted")}>
                      {place.name}
                    </span>
                    <span className="tabular shrink-0 text-ink">{money(place.balance)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Safe to spend</p>
          <p className={cn("tabular mt-2 text-2xl font-semibold tracking-tight", home.safe < 0 ? "text-short-text" : "text-ink")}>
            {money(home.safe)}
          </p>
          <p className="mt-2 text-xs text-muted">{home.safeNote}</p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted">How this is calculated</summary>
            <ul className="mt-2 space-y-1">
              {home.safeRows.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-muted">{row.label}</span>
                  <span className="tabular">{money(row.subtract ? -row.amount : row.amount)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 border-t border-line pt-1 font-semibold">
                <span>Safe to spend</span>
                <span className={cn("tabular", home.safe < 0 ? "text-short-text" : "text-ink")}>{money(home.safe)}</span>
              </li>
            </ul>
            {home.safe < 0 ? (
              <p className="mt-2 text-xs text-muted">
                Negative means the amounts still to pay are larger than your cash. Nothing is blocked; it is a warning.
              </p>
            ) : null}
          </details>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Still owe</p>
          <p className="tabular mt-2 text-2xl font-semibold tracking-tight text-ink">{money(home.owed)}</p>
          <div className="mt-2 space-y-1">
            {owedItems.length > 0 ? (
              <details className="text-sm text-muted">
                <summary className="cursor-pointer underline-offset-2 hover:underline">Still owe {money(home.owed)}</summary>
                <ul className="mt-2 space-y-2">
                  {owedItems.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-card p-3">
                      <div>
                        <p className="font-medium text-ink">{item.label}</p>
                        <p className="text-sm text-muted">{item.detail}</p>
                      </div>
                      <p className="tabular text-sm font-medium text-ink">{money(item.amount)}</p>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="text-sm text-muted">Still owe {money(home.owed)}</p>
            )}
            {cardItems.length > 0 ? <p className="text-xs text-muted">Includes open card balances.</p> : null}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Position</p>
          <p className="tabular mt-2 text-2xl font-semibold tracking-tight text-ink">{money(home.position)}</p>
          <p className="mt-2 text-xs text-muted">Cash + savings − cards − debts − loans</p>
        </div>
      </section>

      {home.settle.length > 0 || home.invoices.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {home.settle.length > 0 ? (
            <section className="min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 text-xs font-semibold uppercase tracking-wide text-muted">To settle ({home.settle.length})</h2>
                <button type="button" onClick={() => onNavigate("/plan/bills")} className="text-xs font-medium text-muted underline hover:text-ink">
                  Open Plan
                </button>
              </div>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.settle.map((item) => {
                  const action = settleAction(item);
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{item.label}</p>
                        <p className="text-xs text-muted">
                          {item.detail}
                          {item.amount != null ? ` · ${money(item.amount)}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAction(action.action, item.id)}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90"
                      >
                        {action.label}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {home.invoices.length > 0 ? (
            <section className="min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 text-xs font-semibold uppercase tracking-wide text-muted">
                  Invoices awaiting payment ({home.invoices.length})
                </h2>
                <button type="button" onClick={() => onNavigate("/work/invoices")} className="text-xs font-medium text-muted underline hover:text-ink">
                  All invoices
                </button>
              </div>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.invoices.map((invoice) => (
                  <div key={invoice.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium text-ink">{invoice.customer}</p>
                        {invoice.overdue ? (
                          <span className="rounded-full bg-short/10 px-2 py-0.5 text-[10px] font-semibold text-short-text">Overdue</span>
                        ) : null}
                      </div>
                      <p className="tabular text-xs text-muted">
                        {invoice.number} · due {invoice.dueDate} · <span className="font-medium text-ink">{money(invoice.remainder)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAction("settle-invoice", invoice.id)}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90"
                    >
                      Settle
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Recent activity</h2>
            <button
              type="button"
              onClick={() => onNavigate("/activity")}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline"
            >
              All activity
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {home.activity.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-card/60 p-4 text-sm text-muted">
              Nothing yet. Use Add — new expenses show up here right away.
            </p>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              {home.activity.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{row.label}</p>
                    <p className="text-xs text-muted">{row.detail}</p>
                  </div>
                  <p className={cn("tabular shrink-0 text-sm font-semibold", row.positive ? "text-ok-text" : "text-ink")}>
                    {row.positive ? "+" : "−"}
                    {money(row.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-6">
          {home.comingUp.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Coming up</h2>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.comingUp.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(comingHref(item))}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{item.label}</p>
                      <p className="text-xs text-muted">{item.when}</p>
                    </div>
                    <p className="tabular shrink-0 text-sm font-medium text-ink">{money(item.amount)}</p>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          {home.forecast ? (
            <section className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Forecast</p>
              <p className="mt-1.5 font-medium text-ink">{home.forecast.name}</p>
              <p className="mt-1 text-sm text-muted">{home.forecast.sentence}</p>
            </section>
          ) : null}
        </div>
      </div>

      {home.debts.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">People you owe ({home.debts.length})</h2>
            <button type="button" onClick={() => onNavigate("/plan/debts")} className="text-xs font-medium text-muted underline hover:text-ink">
              Manage & history
            </button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {home.debts.map((debt) => {
              const paid = Math.max(0, debt.borrowed - debt.left);
              const percent = debt.borrowed > 0 ? Math.min(100, Math.round((paid / debt.borrowed) * 100)) : 0;
              return (
                <div key={debt.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-ink">{debt.person}</p>
                      <p className="mt-0.5 text-xs text-muted">Borrowed {money(debt.borrowed)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular text-lg font-semibold text-ink">{money(debt.left)}</p>
                      <p className="text-[11px] text-muted">still owed</p>
                    </div>
                  </div>
                  {paid > 0 ? (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                        <div className="h-full rounded-full bg-ok" style={{ width: `${percent}%` }} />
                      </div>
                      <p className="text-[11px] text-muted">{percent}% paid back</p>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onAction("settle-debt", debt.id)}
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Settle
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {emptyHint ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-6 text-center">
          <p className="font-medium">{emptyHint}</p>
          <button type="button" className="mt-2 text-sm text-ok-text underline" onClick={() => onNavigate("/settings/payslip")}>
            Open Settings
          </button>
        </div>
      ) : null}
    </div>
  );
}

function settleAction(item: HomeView["settle"][number]): { action: string; label: string } {
  if (item.payslip || item.id.startsWith("payslip-")) return { action: "record-payslip", label: "Received" };
  if (item.detail.startsWith("Card")) return { action: "pay-card", label: "Pay card" };
  if (item.detail.startsWith("Loan")) return { action: "pay-loan", label: "Pay" };
  if (item.amount == null) return { action: "record-payslip", label: "Received" };
  return { action: "settle", label: "Pay" };
}

function comingHref(item: { id: string; label: string }): string {
  if (item.id.startsWith("invoice-renewal-") || item.label.includes(": ")) return "/work/renewals";
  if (item.id.startsWith("bill-")) return "/plan/bills";
  return "/plan/forecasts";
}
