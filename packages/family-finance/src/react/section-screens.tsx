"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, CreditCard, Plus, Search, Wallet } from "lucide-react";
import { formatMoney, type HomeView } from "../home.js";
import { incomeAsCategoryRows, type SpendingRangeId } from "../reports.js";
import { CategoryPeriodReport } from "./category-period-report.js";
import { cn } from "./cn.js";
import { ThemeToggle } from "./theme-toggle.js";

export type ScreenHandlers = {
  home: HomeView;
  route?: string;
  onNavigate: (route: string) => void;
  onAction: (action: string, id?: string) => void;
};

const PLAN_LINKS = [
  { href: "/plan/bills", label: "Bills" },
  { href: "/plan/loans", label: "Monthly loans" },
  { href: "/plan/debts", label: "People you owe" },
  { href: "/plan/cards", label: "Cards" },
  { href: "/plan/forecasts", label: "Forecasts" },
  { href: "/plan/businesses", label: "Businesses" },
  { href: "/plan/categories", label: "Categories" },
];

const WORK_LINKS = [
  { href: "/work/invoices", label: "Invoices" },
  { href: "/work/renewals", label: "Renewals" },
  { href: "/work/customers", label: "Customers" },
  { href: "/work/settled", label: "Settled" },
  { href: "/work/prices", label: "Prices" },
];

const REPORT_LINKS = [
  { href: "/reports", label: "Overview" },
  { href: "/reports/cashflow", label: "Cashflow" },
  { href: "/reports/income", label: "Income" },
  { href: "/reports/spending", label: "Spending" },
  { href: "/reports/invoices", label: "Invoices" },
  { href: "/reports/savings", label: "Savings" },
  { href: "/reports/obligations", label: "Obligations" },
];

const SETTINGS_LINKS = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/household", label: "Household" },
  { href: "/settings/money", label: "Money" },
  { href: "/settings/payslip", label: "Payslip" },
  { href: "/settings/invoices", label: "Invoices" },
  { href: "/settings/app", label: "Connect an app" },
];

const ACTIVITY_FILTERS = [
  { id: "all", label: "All" },
  { id: "salary", label: "Salary" },
  { id: "freelance", label: "Freelance" },
  { id: "other", label: "Other income" },
  { id: "card", label: "Card" },
  { id: "business", label: "Business" },
] as const;

const ACTIVITY_RANGES = [
  { id: "this_week", label: "This week" },
  { id: "this_month", label: "This month" },
  { id: "past_week", label: "Past week" },
  { id: "past_month", label: "Past month" },
  { id: "last_3_months", label: "Last 3 months" },
  { id: "this_year", label: "This year" },
  { id: "last_year", label: "Last year" },
] as const;

const inputClass = "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink";
const primaryBtn = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90";
const smallPrimary = "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90";
const smallSecondary = "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line bg-card px-3 text-sm font-medium text-ink hover:bg-surface";
const smallGhost = "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-ink hover:bg-card";

function pathOf(route = "/"): string {
  const path = route.split(/[?#]/)[0] || "/";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

function queryOf(route: string, key: string): string {
  const query = route.split("?")[1]?.split("#")[0] ?? "";
  return new URLSearchParams(query).get(key) ?? "";
}

function activeHref(path: string, items: ReadonlyArray<{ href: string }>): string {
  const match = items
    .filter((item) => path === item.href || path.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.href ?? items[0]?.href ?? path;
}

function moneyOf(home: HomeView) {
  return (amount: number) => formatMoney(amount, home.currency);
}

function bindSubmit(action: string, onAction: ScreenHandlers["onAction"]) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields: Record<string, string> = {};
    new FormData(event.currentTarget).forEach((value, key) => {
      if (typeof value === "string" && value.trim()) fields[key] = value.trim();
    });
    onAction(action, JSON.stringify(fields));
    event.currentTarget.reset();
  };
}

function Empty({ hint }: { hint: string }) {
  return <div className="rounded-2xl border border-dashed border-line bg-card/60 p-4 text-sm text-muted">{hint}</div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

function SectionTabs({
  items,
  active,
  onNavigate,
}: {
  items: ReadonlyArray<{ href: string; label: string }>;
  active: string;
  onNavigate: (route: string) => void;
}) {
  return (
    <nav
      aria-label="Section"
      className="sticky top-[45px] z-20 -mx-4 mb-6 border-b border-line bg-surface/95 px-4 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8"
    >
      <div className="flex gap-1 overflow-x-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const on = item.href === active;
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => onNavigate(item.href)}
              aria-current={on ? "page" : undefined}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium",
                on ? "bg-ink text-on-ink" : "bg-card text-muted ring-1 ring-line"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Stat({ label, value, tone = "ink" }: { label: string; value: string; tone?: "ink" | "ok" | "short" }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={cn("tabular mt-1 text-xl font-semibold", tone === "ok" && "text-ok-text", tone === "short" && "text-short-text", tone === "ink" && "text-ink")}>
        {value}
      </p>
    </div>
  );
}

function isInvoiceRenewal(item: { id: string }): boolean {
  return item.id.startsWith("invoice-renewal-");
}

function isServiceRenewal(item: { id: string; label: string }): boolean {
  return !item.id.startsWith("bill-") && !isInvoiceRenewal(item) && item.label.includes(": ");
}

function isPayslip(item: HomeView["settle"][number]): boolean {
  return item.amount == null && !item.detail.startsWith("Bill") && !item.detail.startsWith("Card") && !item.detail.startsWith("Loan");
}

function PlanFrame({ active, onNavigate, children }: { active: string; onNavigate: (route: string) => void; children: ReactNode }) {
  return (
    <div>
      <SectionTabs items={PLAN_LINKS} active={active} onNavigate={onNavigate} />
      {children}
    </div>
  );
}

function WorkFrame({ active, onNavigate, children }: { active: string; onNavigate: (route: string) => void; children: ReactNode }) {
  return (
    <div>
      <SectionTabs items={WORK_LINKS} active={active} onNavigate={onNavigate} />
      {children}
    </div>
  );
}

export function ActivityScreen({ home, route = "/activity", onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const placeId = queryOf(route, "place");
  const selected = home.places.find((place) => place.id === placeId) ?? null;
  const [kind, setKind] = useState<(typeof ACTIVITY_FILTERS)[number]["id"]>("all");
  const [range, setRange] = useState<(typeof ACTIVITY_RANGES)[number]["id"]>("this_month");
  const [query, setQuery] = useState("");
  const rangeLabel = ACTIVITY_RANGES.find((item) => item.id === range)?.label ?? "This month";
  const needle = query.trim().toLowerCase();
  const rows = home.activity.filter((row) => {
    if (selected && !row.detail.includes(selected.name)) return false;
    const text = `${row.label} ${row.detail}`.toLowerCase();
    if (needle && !text.includes(needle)) return false;
    if (kind === "salary") return text.includes("salary");
    if (kind === "freelance") return text.includes("freelance");
    if (kind === "other") return row.positive && !text.includes("salary") && !text.includes("freelance");
    if (kind === "card") return text.includes("card");
    if (kind === "business") return text.includes("business");
    return true;
  });
  const moneyIn = rows.filter((row) => row.positive).reduce((sum, row) => sum + row.amount, 0);
  const moneyOut = rows.filter((row) => !row.positive).reduce((sum, row) => sum + row.amount, 0);
  const net = moneyIn - moneyOut;

  return (
    <div className="space-y-5">
      <PageHeader
        title={selected ? selected.name : "Activity"}
        subtitle={selected ? `Account statement · ${rangeLabel}` : `All household accounts · ${rangeLabel}`}
        action={
          <button type="button" className={smallSecondary} onClick={() => onAction("export-activity")}>
            Export
          </button>
        }
      />
      {home.places.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => onNavigate("/activity")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium",
              selected ? "border border-line bg-card text-ink" : "bg-ink text-on-ink shadow-sm"
            )}
          >
            <Wallet className="h-4 w-4" />
            All accounts
          </button>
          {home.places.map((place) => {
            const on = selected?.id === place.id;
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => onNavigate(`/activity?place=${place.id}`)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium",
                  on ? "bg-ink text-on-ink shadow-sm" : "border border-line bg-card text-ink"
                )}
              >
                <span>{place.name}</span>
                <span className={cn("tabular text-xs", on ? "text-on-ink/80" : "text-muted")}>{money(place.balance)}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <section className={cn("grid gap-3", selected ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3")}>
        {selected ? <Stat label="Current balance" value={money(selected.balance)} tone="ok" /> : null}
        <Stat label="Money in" value={`+${money(moneyIn)}`} tone="ok" />
        <Stat label="Money out" value={`−${money(moneyOut)}`} />
        <Stat label={`Net (${rows.length})`} value={`${net >= 0 ? "+" : "−"}${money(Math.abs(net))}`} tone={net < 0 ? "short" : "ink"} />
      </section>
      <div className="flex flex-wrap gap-1.5">
        {ACTIVITY_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={kind === item.id}
            onClick={() => {
              setKind(item.id);
              onAction("filter-activity", item.id);
            }}
            className={cn("rounded-full px-3 py-1 text-xs font-medium", kind === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted")}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ACTIVITY_RANGES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={range === item.id}
            onClick={() => {
              setRange(item.id);
              onAction("activity-range", item.id);
            }}
            className={cn("rounded-full px-3 py-1 text-xs font-medium", range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted")}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search activity"
          className="h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm"
        />
      </div>
      {rows.length === 0 ? (
        <Empty hint="Nothing in this view. Use Add — new expenses show up here right away." />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
          {rows.map((row) => (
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
    </div>
  );
}

export function BillsScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const bills = home.settle.filter((item) => item.detail.startsWith("Bill"));
  return (
    <PlanFrame active="/plan/bills" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Bills" subtitle="Rent, school, internet, and other monthly bills." />
        <section className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {bills.length === 0 ? <Empty hint="Add rent, school, internet, or other monthly bills" /> : null}
          {bills.map((bill) => (
            <div key={bill.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="font-medium text-ink">{bill.label}</p>
              <p className="text-sm text-muted">
                {bill.detail}
                {bill.amount != null ? ` · ${money(bill.amount)}` : ""}
              </p>
              <button type="button" className={smallPrimary} onClick={() => onAction("settle", bill.id)}>
                <CheckCircle2 className="h-4 w-4" />
                Pay
              </button>
            </div>
          ))}
          <form onSubmit={bindSubmit("add-bill", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full">
            <p className="text-sm font-medium">New bill</p>
            <Field label="Name"><input name="name" placeholder="Rent" required className={inputClass} /></Field>
            <Field label="Amount"><input name="amount" placeholder="40.00" required className={inputClass} /></Field>
            <Field label="Due day of month"><input name="dueDay" type="number" min={1} max={31} placeholder="10" required className={inputClass} /></Field>
            <Field label="End month (optional)"><input name="endMonth" type="month" className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Add bill</button>
          </form>
        </section>
      </div>
    </PlanFrame>
  );
}

export function LoansScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const loans = home.settle.filter((item) => item.detail.startsWith("Loan"));
  return (
    <PlanFrame active="/plan/loans" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Monthly loans" subtitle="Fixed payments such as an apartment or car loan." />
        <section className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {loans.length === 0 ? <Empty hint="Add your apartment loan" /> : null}
          {loans.map((loan) => (
            <div key={loan.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="font-medium text-ink">{loan.label}</p>
              <p className="text-sm text-muted">
                {loan.detail}
                {loan.amount != null ? ` · ${money(loan.amount)}` : ""}
              </p>
              <button type="button" className={smallPrimary} onClick={() => onAction("pay-loan", loan.id)}>
                <CheckCircle2 className="h-4 w-4" />
                Pay
              </button>
            </div>
          ))}
          <form onSubmit={bindSubmit("add-loan", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full">
            <p className="text-sm font-medium">New loan</p>
            <Field label="Name"><input name="name" placeholder="Apartment" required className={inputClass} /></Field>
            <Field label="Monthly amount"><input name="monthlyAmount" placeholder="500.00" required className={inputClass} /></Field>
            <Field label="Start month"><input name="startMonth" type="month" required className={inputClass} /></Field>
            <Field label="End month"><input name="endMonth" type="month" required className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Add loan</button>
          </form>
        </section>
      </div>
    </PlanFrame>
  );
}

export function DebtsScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const owed = home.debts.reduce((sum, debt) => sum + debt.left, 0);
  const settled = home.debts.reduce((sum, debt) => sum + Math.max(0, debt.borrowed - debt.left), 0);
  return (
    <PlanFrame active="/plan/debts" onNavigate={onNavigate}>
      <div className="space-y-6">
        <PageHeader
          title="People you owe"
          subtitle="One running balance per person."
          action={
            <button type="button" className={primaryBtn} onClick={() => onAction("borrow")}>
              <Plus className="h-4 w-4" />
              Borrow from person
            </button>
          }
        />
        <p className="text-sm text-muted">
          For fixed monthly bank or apartment loans, open{" "}
          <button type="button" className="font-medium text-ink underline" onClick={() => onNavigate("/plan/loans")}>
            Monthly loans
          </button>
          .
        </p>
        <section className="grid grid-cols-3 gap-3">
          <Stat label="Still owed" value={money(owed)} />
          <Stat label="People" value={String(home.debts.length)} />
          <Stat label="Settled" value={money(settled)} tone="ok" />
        </section>
        {home.debts.length === 0 ? <Empty hint="Borrow from someone and the balance shows here." /> : null}
        <div className="grid gap-3 lg:grid-cols-2">
          {home.debts.map((debt) => {
            const paid = Math.max(0, debt.borrowed - debt.left);
            const percent = debt.borrowed > 0 ? Math.min(100, Math.round((paid / debt.borrowed) * 100)) : 0;
            return (
              <div key={debt.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="truncate text-base font-semibold text-ink">{debt.person}</p>
                    <p className="mt-0.5 text-xs text-muted">Borrowed {money(debt.borrowed)}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-lg font-semibold text-ink">{money(debt.left)}</p>
                    <p className="text-[11px] text-muted">still owed</p>
                  </div>
                </div>
                {paid > 0 ? (
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                    <div className="h-full rounded-full bg-ok" style={{ width: `${percent}%` }} />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={smallPrimary} onClick={() => onAction("settle-debt", debt.id)}>
                    <CheckCircle2 className="h-4 w-4" />
                    Settle
                  </button>
                  <button type="button" className={smallSecondary} onClick={() => onAction("borrow", debt.id)}>
                    <Plus className="h-4 w-4" />
                    Borrow more
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PlanFrame>
  );
}

export function CardsScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const cards = home.settle.filter((item) => item.detail.startsWith("Card"));
  return (
    <PlanFrame active="/plan/cards" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Credit cards" subtitle="Cards and open cycles waiting to be paid." />
        <section className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {cards.length === 0 ? <Empty hint="Add a card to track its payoff day and balance." /> : null}
          {cards.map((card) => (
            <div key={card.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{card.label}</p>
                  <p className="text-sm text-muted">
                    {card.detail}
                    {card.amount != null ? ` · ${money(card.amount)}` : ""}
                  </p>
                </div>
                <CreditCard className="h-5 w-5 text-muted" />
              </div>
              <button type="button" className={smallPrimary} onClick={() => onAction("pay-card", card.id)}>
                Pay card
              </button>
            </div>
          ))}
          <form onSubmit={bindSubmit("add-card", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full">
            <p className="text-sm font-medium">New card</p>
            <Field label="Name"><input name="name" placeholder="Visa" required className={inputClass} /></Field>
            <Field label="Payoff day"><input name="payoffDay" type="number" min={1} max={31} placeholder="15" required className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Add card</button>
          </form>
        </section>
      </div>
    </PlanFrame>
  );
}

export function ForecastsScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const rows = home.comingUp.filter(
    (item) => item.label !== home.forecast?.name && !item.id.startsWith("bill-") && !isInvoiceRenewal(item) && !isServiceRenewal(item)
  );
  return (
    <PlanFrame active="/plan/forecasts" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Future costs" subtitle="Upcoming costs to set money aside for." />
        <section className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {!home.forecast && rows.length === 0 ? <Empty hint="Add a future cost to save toward" /> : null}
          {home.forecast ? (
            <div className="space-y-2 rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="font-medium text-ink">{home.forecast.name}</p>
              <p className="text-sm text-muted">{home.forecast.sentence}</p>
              <button type="button" className={smallSecondary} onClick={() => onAction("edit-forecast", home.forecast?.name)}>
                Edit forecast
              </button>
            </div>
          ) : null}
          {rows.map((item) => (
            <div key={item.id} className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="font-medium text-ink">{item.label}</p>
              <p className="text-sm text-muted">{item.when} · {money(item.amount)}</p>
            </div>
          ))}
          <form onSubmit={bindSubmit("add-forecast", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full">
            <p className="text-sm font-medium">New forecast</p>
            <Field label="Name"><input name="name" placeholder="School fees" required className={inputClass} /></Field>
            <Field label="Amount"><input name="amount" placeholder="1200.00" required className={inputClass} /></Field>
            <Field label="Month"><input name="month" type="month" required className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Add forecast</button>
          </form>
        </section>
      </div>
    </PlanFrame>
  );
}

export function BusinessesScreen({ onNavigate, onAction }: ScreenHandlers) {
  return (
    <PlanFrame active="/plan/businesses" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Businesses" subtitle="Side businesses used when logging income and spend." />
        <Empty hint="Add a business for work income and expenses" />
        <form onSubmit={bindSubmit("add-business", onAction)} className="flex max-w-lg gap-2">
          <input name="name" placeholder="Domain sales" required className={cn(inputClass, "min-w-0 flex-1")} />
          <button type="submit" className={primaryBtn}>Add</button>
        </form>
      </div>
    </PlanFrame>
  );
}

export function CategoriesScreen({ onNavigate, onAction }: ScreenHandlers) {
  return (
    <PlanFrame active="/plan/categories" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Categories" subtitle="Spending labels for family and business expenses." />
        <form onSubmit={bindSubmit("add-category", onAction)} className="grid max-w-lg gap-2 sm:grid-cols-[1fr_auto_auto]">
          <input name="name" placeholder="New category" required className={inputClass} />
          <select name="kind" className="h-11 rounded-xl border border-line bg-card px-3 text-sm" defaultValue="FAMILY">
            <option value="FAMILY">Family</option>
            <option value="BUSINESS">Business</option>
          </select>
          <button type="submit" className={primaryBtn}>Add</button>
        </form>
      </div>
    </PlanFrame>
  );
}

export function MoneyScreen({ home, route = "/money", onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const savings = pathOf(route).startsWith("/savings") || route.includes("tab=savings");
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold">Money</h1>
          <p className="text-sm text-muted">Accounts and wallets are what you spend from. Savings stays aside until you move it into an account.</p>
        </div>
        <nav className="flex gap-2" aria-label="Money">
          <button type="button" onClick={() => onNavigate("/money")} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", savings ? "border border-line bg-card text-ink" : "bg-ink text-on-ink")}>
            Accounts
          </button>
          <button type="button" onClick={() => onNavigate("/money?tab=savings")} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", savings ? "bg-ink text-on-ink" : "border border-line bg-card text-ink")}>
            Savings
          </button>
        </nav>
      </header>
      {savings ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Position</p>
            <p className="tabular mt-2 text-3xl font-semibold text-ink">{money(home.position)}</p>
            <p className="mt-2 text-sm text-muted">Cash + savings − cards − debts − loans</p>
          </div>
          <Empty hint="Savings stays aside until you move it into an account." />
          <button type="button" className={primaryBtn} onClick={() => onAction("add-savings")}>
            <Plus className="h-4 w-4" />
            Add savings
          </button>
        </section>
      ) : (
        <section className="space-y-6">
          <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Cash</p>
            <p className="tabular mt-2 text-3xl font-semibold text-ok-text">{money(home.cash)}</p>
          </div>
          {home.places.length === 0 ? <Empty hint="Add an account to hold cash." /> : null}
          {home.places.length > 0 ? (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              {home.places.map((place) => (
                <li key={place.id}>
                  <button type="button" onClick={() => onNavigate(`/activity?place=${place.id}`)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface">
                    <span className={cn("truncate", place.yours ? "font-medium text-ink" : "text-muted")}>{place.name}</span>
                    <span className="tabular text-ink">{money(place.balance)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {home.places.length >= 2 ? (
            <form onSubmit={bindSubmit("move-money", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="text-sm font-medium">Move money</p>
              <Field label="From">
                <select name="from" className={inputClass} defaultValue={home.places[0]?.id}>
                  {home.places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                </select>
              </Field>
              <Field label="To">
                <select name="to" className={inputClass} defaultValue={home.places[1]?.id}>
                  {home.places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                </select>
              </Field>
              <Field label="Amount"><input name="amount" placeholder="25.00" required className={inputClass} /></Field>
              <button type="submit" className={primaryBtn}>Move</button>
            </form>
          ) : null}
          <button type="button" className={smallSecondary} onClick={() => onAction("add-account")}>
            <Plus className="h-4 w-4" />
            Add account
          </button>
        </section>
      )}
    </div>
  );
}

export function InvoicesScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const [tab, setTab] = useState<"all" | "overdue">("all");
  const [query, setQuery] = useState("");
  const overdueCount = home.invoices.filter((invoice) => invoice.overdue).length;
  const outstanding = home.invoices.reduce((sum, invoice) => sum + invoice.remainder, 0);
  const needle = query.trim().toLowerCase();
  const rows = home.invoices.filter((invoice) => {
    if (tab === "overdue" && !invoice.overdue) return false;
    if (!needle) return true;
    return invoice.customer.toLowerCase().includes(needle) || invoice.number.toLowerCase().includes(needle);
  });
  return (
    <WorkFrame active="/work/invoices" onNavigate={onNavigate}>
      <div className="space-y-6">
        <PageHeader
          title="Invoices"
          subtitle="Collect open balances in one click or issue a new invoice."
          action={
            <button type="button" className={primaryBtn} onClick={() => onAction("new-invoice")}>
              <Plus className="h-4 w-4" />
              New invoice
            </button>
          }
        />
        <section className="grid grid-cols-3 gap-3">
          <Stat label="Outstanding" value={money(outstanding)} />
          <Stat label="Open" value={String(home.invoices.length)} />
          <Stat label="Overdue" value={String(overdueCount)} tone={overdueCount > 0 ? "short" : "ink"} />
        </section>
        {home.invoices.length === 0 ? <Empty hint="Open invoices show here until they are paid." /> : null}
        {home.invoices.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {([{ id: "all" as const, label: `All open (${home.invoices.length})` }, { id: "overdue" as const, label: `Overdue (${overdueCount})` }]).map((item) => (
                <button key={item.id} type="button" onClick={() => setTab(item.id)} className={cn("rounded-full px-3 py-1.5 text-xs font-medium", tab === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted")}>
                  {item.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customer or INV-#" className="h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm" />
            </div>
          </div>
        ) : null}
        {rows.length === 0 && home.invoices.length > 0 ? <Empty hint="Nothing matches this filter." /> : null}
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((invoice) => (
            <div key={invoice.id} className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium text-ink">{invoice.customer}</p>
                    {invoice.overdue ? <span className="rounded-full bg-short/10 px-2 py-0.5 text-[10px] font-semibold text-short-text">Overdue</span> : null}
                  </div>
                  <p className="text-sm text-muted">{invoice.number} · due {invoice.dueDate}</p>
                </div>
                <p className="tabular text-sm font-semibold text-ink">{money(invoice.remainder)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={smallPrimary} onClick={() => onAction("settle-invoice", invoice.id)}>Settle</button>
                <button type="button" className={smallGhost} onClick={() => onAction("void-invoice", invoice.id)}>Void</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </WorkFrame>
  );
}

export function RenewalsScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const invoiceRenewals = home.comingUp.filter((item) => isInvoiceRenewal(item));
  const services = home.comingUp.filter((item) => isServiceRenewal(item));
  return (
    <WorkFrame active="/work/renewals" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Renewals" subtitle="Upcoming domain, email, and hosting renewals." />
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Invoice renewals</h2>
            <p className="text-sm text-muted">Yearly invoices that were paid. Re-issue each one when its date comes up.</p>
          </div>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {invoiceRenewals.length === 0 ? <Empty hint="Tick Repeat every year when you create an invoice. Once it is fully paid, its reminder for next year shows here." /> : null}
            {invoiceRenewals.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 shadow-card">
                <div>
                  <p className="font-medium text-ink">{item.label}</p>
                  <p className="text-sm text-muted">Renews {item.when} · {money(item.amount)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={smallGhost} onClick={() => onAction("dismiss-renewal", item.id)}>Stop repeating</button>
                  <button type="button" className={smallPrimary} onClick={() => onAction("reissue-invoice", item.id)}>Re-issue invoice</button>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Service renewals</h2>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {services.length === 0 ? <Empty hint="Add a customer and a renewal service" /> : null}
            {services.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 shadow-card">
                <div>
                  <p className="font-medium text-ink">{item.label}</p>
                  <p className="text-sm text-muted">Renews {item.when} · {money(item.amount)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={smallSecondary} onClick={() => onAction("whatsapp-renewal", item.id)}>Send WhatsApp</button>
                  <button type="button" className={smallPrimary} onClick={() => onAction("invoice-service", item.id)}>Invoice</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </WorkFrame>
  );
}

export function CustomersScreen({ home, onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const grouped = new Map<string, { name: string; remainder: number; count: number }>();
  for (const invoice of home.invoices) {
    const row = grouped.get(invoice.customer) ?? { name: invoice.customer, remainder: 0, count: 0 };
    row.remainder += invoice.remainder;
    row.count += 1;
    grouped.set(invoice.customer, row);
  }
  const customers = [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <WorkFrame active="/work/customers" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Customers" subtitle="People and companies you invoice, with their services." />
        <section className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {customers.length === 0 ? <Empty hint="Add a customer before you send an invoice." /> : null}
          {customers.map((customer) => (
            <div key={customer.name} className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">{customer.name}</p>
                  <p className="text-sm text-muted">{customer.count} open invoice{customer.count === 1 ? "" : "s"}</p>
                </div>
                <p className={cn("text-sm font-medium", customer.remainder > 0 ? "text-short-text" : "text-muted")}>Balance {money(customer.remainder)}</p>
              </div>
              <button type="button" className={`${smallSecondary} mt-3`} onClick={() => onAction("add-service", customer.name)}>Add service</button>
            </div>
          ))}
        </section>
        <form onSubmit={bindSubmit("add-customer", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4">
          <p className="text-sm font-medium">New customer</p>
          <Field label="Name"><input name="name" required className={inputClass} /></Field>
          <Field label="Phone"><input name="phone" className={inputClass} /></Field>
          <Field label="Email"><input name="email" type="email" className={inputClass} /></Field>
          <button type="submit" className={primaryBtn}>Add customer</button>
        </form>
      </div>
    </WorkFrame>
  );
}

export function SettledScreen({ onNavigate, onAction }: ScreenHandlers) {
  return (
    <WorkFrame active="/work/settled" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Paid and void" subtitle="Settled invoices and receipt links." />
        <Empty hint="Settled invoices show here" />
        <button
          type="button"
          className={smallSecondary}
          onClick={() => {
            onAction("open-invoices");
            onNavigate("/work/invoices");
          }}
        >
          Review open invoices
        </button>
      </div>
    </WorkFrame>
  );
}

export function PricesScreen({ onNavigate, onAction }: ScreenHandlers) {
  return (
    <WorkFrame active="/work/prices" onNavigate={onNavigate}>
      <div className="space-y-8">
        <PageHeader title="Price list" subtitle="Default prices for invoice line categories." />
        <form onSubmit={bindSubmit("add-price", onAction)} className="grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4">
          <Field label="Add category"><input name="name" placeholder="Category name" required className={inputClass} /></Field>
          <Field label="Default price"><input name="defaultPrice" placeholder="25.00" required className={inputClass} /></Field>
          <button type="submit" className={primaryBtn}>Add category</button>
        </form>
      </div>
    </WorkFrame>
  );
}

export function ReportsScreen({ home, route = "/reports", onNavigate, onAction }: ScreenHandlers) {
  const money = moneyOf(home);
  const active = activeHref(pathOf(route), REPORT_LINKS);
  const [range, setRange] = useState<SpendingRangeId>("this_month");
  const ranges: Array<{ id: SpendingRangeId; label: string }> = [
    { id: "this_month", label: "This month" },
    { id: "last_month", label: "Last month" },
    { id: "this_year", label: "This year" },
    { id: "last_year", label: "Last year" },
    { id: "all", label: "All time" },
  ];
  const income = home.activity.filter((row) => row.positive);
  const spending = home.activity.filter((row) => !row.positive);
  const spendingRows = home.spending ?? [];
  const incomeRows = incomeAsCategoryRows(home.income ?? []);
  return (
    <div>
      <SectionTabs items={REPORT_LINKS} active={active} onNavigate={onNavigate} />
      <div className="space-y-6">
        <header className="space-y-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
            <p className="text-sm text-muted">Leftover matches Home. Figures are the current books snapshot.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ranges.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={range === item.id}
                onClick={() => {
                  setRange(item.id);
                  onAction("report-range", item.id);
                }}
                className={cn("rounded-full px-3 py-1.5 text-sm font-medium", range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted")}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>
        {active === "/reports" ? (
          <div className="space-y-6">
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Cash" value={money(home.cash)} tone="ok" />
              <Stat label="Safe to spend" value={money(home.safe)} tone={home.safe < 0 ? "short" : "ink"} />
              <Stat label="Still owe" value={money(home.owed)} />
              <Stat label="Position" value={money(home.position)} tone={home.position < 0 ? "short" : "ok"} />
            </section>
            <CategoryPeriodReport
              rows={incomeRows}
              currency={home.currency}
              range={range}
              title="Income by month or year"
              description="Pick a kind such as Freelance and see how much you made across months or years."
              empty="No income in this range."
              pickerLabel="Kind"
              preferredName="Freelance"
            />
            <CategoryPeriodReport rows={spendingRows} currency={home.currency} range={range} />
          </div>
        ) : null}
        {active === "/reports/cashflow" ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Accounts</h2>
            {home.places.length === 0 ? <Empty hint="Add an account to see cashflow." /> : (
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.places.map((place) => (
                  <li key={place.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="font-medium text-ink">{place.name}</span>
                    <span className="tabular">{money(place.balance)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
        {active === "/reports/income" ? (
          <div className="space-y-6">
            <CategoryPeriodReport
              rows={incomeRows}
              currency={home.currency}
              range={range}
              title="Income by month or year"
              description="Pick a kind such as Freelance and see how much you made across months or years."
              empty="No income in this range."
              pickerLabel="Kind"
              preferredName="Freelance"
            />
            <ActivityBlock title="Income" rows={income} empty="No income in the latest activity." money={money} />
          </div>
        ) : null}
        {active === "/reports/spending" ? (
          <div className="space-y-6">
            <CategoryPeriodReport rows={spendingRows} currency={home.currency} range={range} />
            <ActivityBlock title="Spending" rows={spending} empty="No spending in the latest activity." money={money} />
          </div>
        ) : null}
        {active === "/reports/invoices" ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Open invoices</h2>
            {home.invoices.length === 0 ? <Empty hint="No open invoices." /> : (
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.invoices.map((invoice) => (
                  <div key={invoice.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">{invoice.customer}</p>
                      <p className="text-xs text-muted">{invoice.number} · due {invoice.dueDate}</p>
                    </div>
                    <button type="button" className={smallPrimary} onClick={() => onAction("settle-invoice", invoice.id)}>{money(invoice.remainder)}</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}
        {active === "/reports/savings" ? (
          <section className="grid gap-3 sm:grid-cols-2">
            <Stat label="Position" value={money(home.position)} tone={home.position < 0 ? "short" : "ok"} />
            <Stat label="Safe to spend" value={money(home.safe)} tone={home.safe < 0 ? "short" : "ink"} />
            <button type="button" className={smallSecondary} onClick={() => onNavigate("/money?tab=savings")}>Open savings</button>
          </section>
        ) : null}
        {active === "/reports/obligations" ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Still to pay</h2>
            {home.settle.length === 0 && home.debts.length === 0 ? <Empty hint="Nothing outstanding." /> : (
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {home.settle.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">{item.label}</p>
                      <p className="text-xs text-muted">{item.detail}</p>
                    </div>
                    <span className="tabular">{item.amount != null ? money(item.amount) : "—"}</span>
                  </div>
                ))}
                {home.debts.map((debt) => (
                  <div key={debt.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">{debt.person}</p>
                      <p className="text-xs text-muted">Borrowed {money(debt.borrowed)}</p>
                    </div>
                    <button type="button" className={smallPrimary} onClick={() => onAction("settle-debt", debt.id)}>{money(debt.left)}</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

function ActivityBlock({
  title,
  rows,
  empty,
  money,
}: {
  title: string;
  rows: HomeView["activity"];
  empty: string;
  money: (amount: number) => string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      {rows.length === 0 ? <Empty hint={empty} /> : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{row.label}</p>
                <p className="text-xs text-muted">{row.detail}</p>
              </div>
              <p className={cn("tabular text-sm font-semibold", row.positive ? "text-ok-text" : "text-ink")}>
                {row.positive ? "+" : "−"}
                {money(row.amount)}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function SettingsScreen({
  home,
  route = "/settings/profile",
  onNavigate,
  onAction,
  displayName = "You",
}: ScreenHandlers & { displayName?: string }) {
  const path = pathOf(route);
  const active = activeHref(path === "/settings" ? "/settings/profile" : path, SETTINGS_LINKS);
  const payslips = home.settle.filter((item) => isPayslip(item));
  const money = moneyOf(home);
  return (
    <div>
      <SectionTabs items={SETTINGS_LINKS} active={active} onNavigate={onNavigate} />
      {active === "/settings/profile" ? (
        <div className="space-y-8">
          <PageHeader title="Profile" subtitle="Manage your name, password, and app preferences." />
          <form onSubmit={bindSubmit("save-profile", onAction)} className="grid max-w-lg gap-3 rounded-2xl border border-line bg-card p-4 shadow-card">
            <Field label="Name"><input name="displayName" defaultValue={displayName} required className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Save profile</button>
          </form>
          <section className="max-w-lg space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Password & security</h2>
            <p className="text-sm text-muted">Changing your password signs out other devices.</p>
            <button type="button" className={smallSecondary} onClick={() => onAction("change-password")}>Change password</button>
          </section>
          <section className="max-w-lg space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Appearance & app</h2>
            <div className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
              <div>
                <p className="font-medium">Theme</p>
                <p className="mt-0.5 text-sm text-muted">Light, dark, or match your device.</p>
              </div>
              <ThemeToggle />
            </div>
          </section>
          <section className="max-w-lg border-t border-line pt-6">
            <button type="button" className={smallSecondary} onClick={() => onAction("sign-out")}>Sign out</button>
          </section>
        </div>
      ) : null}
      {active === "/settings/household" ? (
        <div className="space-y-6">
          <PageHeader title="Household" subtitle={home.householdName} />
          <form key={`${home.householdName}-${home.currency}`} onSubmit={bindSubmit("save-household", onAction)} className="grid max-w-lg gap-3">
            <Field label="Household name"><input name="householdName" defaultValue={home.householdName} required className={inputClass} /></Field>
            <Field label="Books currency"><input name="currency" defaultValue={home.currency} required maxLength={8} className={inputClass} /></Field>
            <button type="submit" className={primaryBtn}>Save household</button>
          </form>
        </div>
      ) : null}
      {active === "/settings/money" ? (
        <div className="space-y-6">
          <PageHeader title="Money" subtitle={`Books currency ${home.currency}. Cash on hand ${money(home.cash)}.`} />
          <button type="button" className={primaryBtn} onClick={() => onAction("edit-money-settings")}>Edit money settings</button>
          <button type="button" className={smallSecondary} onClick={() => onNavigate("/money")}>Open accounts</button>
        </div>
      ) : null}
      {active === "/settings/payslip" ? (
        <div className="space-y-6">
          <PageHeader title="Payslip" subtitle="Record salary when the month is ready to settle." />
          {payslips.length === 0 ? <Empty hint="Add a payslip template so salary can be recorded each month." /> : null}
          <div className="space-y-2">
            {payslips.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 shadow-card">
                <div>
                  <p className="font-medium text-ink">{item.label}</p>
                  <p className="text-xs text-muted">{item.detail}</p>
                </div>
                <button type="button" className={smallPrimary} onClick={() => onAction("record-payslip", item.id)}>Record</button>
              </div>
            ))}
          </div>
          <button type="button" className={primaryBtn} onClick={() => onAction("add-payslip")}>Add payslip</button>
        </div>
      ) : null}
      {active === "/settings/invoices" ? (
        <div className="space-y-6">
          <PageHeader title="Invoices" subtitle="Brand and defaults used when you issue an invoice." />
          <button type="button" className={primaryBtn} onClick={() => onAction("edit-invoice-settings")}>Edit invoice settings</button>
        </div>
      ) : null}
      {active === "/settings/app" ? (
        <div className="space-y-6">
          <PageHeader title="Connect an app" subtitle="Show a code so a phone can open these books." />
          <button type="button" className={primaryBtn} onClick={() => onAction("connect-app")}>Show pairing code</button>
        </div>
      ) : null}
    </div>
  );
}
