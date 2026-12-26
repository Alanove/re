"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { CheckCircle2, CreditCard, Plus, Search, Wallet } from "lucide-react";
import { formatMoney } from "../home.js";
import { incomeAsCategoryRows } from "../reports.js";
import { CategoryPeriodReport } from "./category-period-report.js";
import { cn } from "./cn.js";
import { ThemeToggle } from "./theme-toggle.js";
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
];
const ACTIVITY_RANGES = [
    { id: "this_week", label: "This week" },
    { id: "this_month", label: "This month" },
    { id: "past_week", label: "Past week" },
    { id: "past_month", label: "Past month" },
    { id: "last_3_months", label: "Last 3 months" },
    { id: "this_year", label: "This year" },
    { id: "last_year", label: "Last year" },
];
const inputClass = "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink";
const primaryBtn = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90";
const smallPrimary = "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90";
const smallSecondary = "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line bg-card px-3 text-sm font-medium text-ink hover:bg-surface";
const smallGhost = "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-ink hover:bg-card";
function pathOf(route = "/") {
    const path = route.split(/[?#]/)[0] || "/";
    if (path.length > 1 && path.endsWith("/"))
        return path.slice(0, -1);
    return path || "/";
}
function queryOf(route, key) {
    const query = route.split("?")[1]?.split("#")[0] ?? "";
    return new URLSearchParams(query).get(key) ?? "";
}
function activeHref(path, items) {
    const match = items
        .filter((item) => path === item.href || path.startsWith(`${item.href}/`))
        .sort((a, b) => b.href.length - a.href.length)[0];
    return match?.href ?? items[0]?.href ?? path;
}
function moneyOf(home) {
    return (amount) => formatMoney(amount, home.currency);
}
function bindSubmit(action, onAction) {
    return (event) => {
        event.preventDefault();
        const fields = {};
        new FormData(event.currentTarget).forEach((value, key) => {
            if (typeof value === "string" && value.trim())
                fields[key] = value.trim();
        });
        onAction(action, JSON.stringify(fields));
        event.currentTarget.reset();
    };
}
function Empty({ hint }) {
    return _jsx("div", { className: "rounded-2xl border border-dashed border-line bg-card/60 p-4 text-sm text-muted", children: hint });
}
function Field({ label, children }) {
    return (_jsxs("label", { className: "block space-y-1 text-sm", children: [_jsx("span", { className: "font-medium text-ink", children: label }), children] }));
}
function PageHeader({ title, subtitle, action }) {
    return (_jsxs("header", { className: "flex flex-wrap items-start justify-between gap-3", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: title }), _jsx("p", { className: "text-sm text-muted", children: subtitle })] }), action] }));
}
function SectionTabs({ items, active, onNavigate, }) {
    return (_jsx("nav", { "aria-label": "Section", className: "sticky top-[45px] z-20 -mx-4 mb-6 border-b border-line bg-surface/95 px-4 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8", children: _jsx("div", { className: "flex gap-1 overflow-x-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", children: items.map((item) => {
                const on = item.href === active;
                return (_jsx("button", { type: "button", onClick: () => onNavigate(item.href), "aria-current": on ? "page" : undefined, className: cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium", on ? "bg-ink text-on-ink" : "bg-card text-muted ring-1 ring-line"), children: item.label }, item.href));
            }) }) }));
}
function Stat({ label, value, tone = "ink" }) {
    return (_jsxs("div", { className: "rounded-2xl border border-line bg-card p-3.5 shadow-card", children: [_jsx("p", { className: "text-xs font-medium uppercase tracking-wide text-muted", children: label }), _jsx("p", { className: cn("tabular mt-1 text-xl font-semibold", tone === "ok" && "text-ok-text", tone === "short" && "text-short-text", tone === "ink" && "text-ink"), children: value })] }));
}
function isInvoiceRenewal(item) {
    return item.id.startsWith("invoice-renewal-");
}
function isServiceRenewal(item) {
    return !item.id.startsWith("bill-") && !isInvoiceRenewal(item) && item.label.includes(": ");
}
function isPayslip(item) {
    return item.amount == null && !item.detail.startsWith("Bill") && !item.detail.startsWith("Card") && !item.detail.startsWith("Loan");
}
function PlanFrame({ active, onNavigate, children }) {
    return (_jsxs("div", { children: [_jsx(SectionTabs, { items: PLAN_LINKS, active: active, onNavigate: onNavigate }), children] }));
}
function WorkFrame({ active, onNavigate, children }) {
    return (_jsxs("div", { children: [_jsx(SectionTabs, { items: WORK_LINKS, active: active, onNavigate: onNavigate }), children] }));
}
export function ActivityScreen({ home, route = "/activity", onNavigate, onAction }) {
    const money = moneyOf(home);
    const placeId = queryOf(route, "place");
    const selected = home.places.find((place) => place.id === placeId) ?? null;
    const [kind, setKind] = useState("all");
    const [range, setRange] = useState("this_month");
    const [query, setQuery] = useState("");
    const rangeLabel = ACTIVITY_RANGES.find((item) => item.id === range)?.label ?? "This month";
    const needle = query.trim().toLowerCase();
    const rows = home.activity.filter((row) => {
        if (selected && !row.detail.includes(selected.name))
            return false;
        const text = `${row.label} ${row.detail}`.toLowerCase();
        if (needle && !text.includes(needle))
            return false;
        if (kind === "salary")
            return text.includes("salary");
        if (kind === "freelance")
            return text.includes("freelance");
        if (kind === "other")
            return row.positive && !text.includes("salary") && !text.includes("freelance");
        if (kind === "card")
            return text.includes("card");
        if (kind === "business")
            return text.includes("business");
        return true;
    });
    const moneyIn = rows.filter((row) => row.positive).reduce((sum, row) => sum + row.amount, 0);
    const moneyOut = rows.filter((row) => !row.positive).reduce((sum, row) => sum + row.amount, 0);
    const net = moneyIn - moneyOut;
    return (_jsxs("div", { className: "space-y-5", children: [_jsx(PageHeader, { title: selected ? selected.name : "Activity", subtitle: selected ? `Account statement · ${rangeLabel}` : `All household accounts · ${rangeLabel}`, action: _jsx("button", { type: "button", className: smallSecondary, onClick: () => onAction("export-activity"), children: "Export" }) }), home.places.length > 0 ? (_jsxs("div", { className: "flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", children: [_jsxs("button", { type: "button", onClick: () => onNavigate("/activity"), className: cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium", selected ? "border border-line bg-card text-ink" : "bg-ink text-on-ink shadow-sm"), children: [_jsx(Wallet, { className: "h-4 w-4" }), "All accounts"] }), home.places.map((place) => {
                        const on = selected?.id === place.id;
                        return (_jsxs("button", { type: "button", onClick: () => onNavigate(`/activity?place=${place.id}`), className: cn("inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium", on ? "bg-ink text-on-ink shadow-sm" : "border border-line bg-card text-ink"), children: [_jsx("span", { children: place.name }), _jsx("span", { className: cn("tabular text-xs", on ? "text-on-ink/80" : "text-muted"), children: money(place.balance) })] }, place.id));
                    })] })) : null, _jsxs("section", { className: cn("grid gap-3", selected ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3"), children: [selected ? _jsx(Stat, { label: "Current balance", value: money(selected.balance), tone: "ok" }) : null, _jsx(Stat, { label: "Money in", value: `+${money(moneyIn)}`, tone: "ok" }), _jsx(Stat, { label: "Money out", value: `−${money(moneyOut)}` }), _jsx(Stat, { label: `Net (${rows.length})`, value: `${net >= 0 ? "+" : "−"}${money(Math.abs(net))}`, tone: net < 0 ? "short" : "ink" })] }), _jsx("div", { className: "flex flex-wrap gap-1.5", children: ACTIVITY_FILTERS.map((item) => (_jsx("button", { type: "button", "aria-pressed": kind === item.id, onClick: () => {
                        setKind(item.id);
                        onAction("filter-activity", item.id);
                    }, className: cn("rounded-full px-3 py-1 text-xs font-medium", kind === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) }), _jsx("div", { className: "flex flex-wrap gap-1.5", children: ACTIVITY_RANGES.map((item) => (_jsx("button", { type: "button", "aria-pressed": range === item.id, onClick: () => {
                        setRange(item.id);
                        onAction("activity-range", item.id);
                    }, className: cn("rounded-full px-3 py-1 text-xs font-medium", range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) }), _jsxs("div", { className: "relative w-full sm:w-64", children: [_jsx(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" }), _jsx("input", { value: query, onChange: (event) => setQuery(event.target.value), placeholder: "Search activity", className: "h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm" })] }), rows.length === 0 ? (_jsx(Empty, { hint: "Nothing in this view. Use Add \u2014 new expenses show up here right away." })) : (_jsx("div", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: rows.map((row) => (_jsxs("div", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate font-medium text-ink", children: row.label }), _jsx("p", { className: "text-xs text-muted", children: row.detail })] }), _jsxs("p", { className: cn("tabular shrink-0 text-sm font-semibold", row.positive ? "text-ok-text" : "text-ink"), children: [row.positive ? "+" : "−", money(row.amount)] })] }, row.id))) }))] }));
}
export function BillsScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const bills = home.settle.filter((item) => item.detail.startsWith("Bill"));
    return (_jsx(PlanFrame, { active: "/plan/bills", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Bills", subtitle: "Rent, school, internet, and other monthly bills." }), _jsxs("section", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [bills.length === 0 ? _jsx(Empty, { hint: "Add rent, school, internet, or other monthly bills" }) : null, bills.map((bill) => (_jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "font-medium text-ink", children: bill.label }), _jsxs("p", { className: "text-sm text-muted", children: [bill.detail, bill.amount != null ? ` · ${money(bill.amount)}` : ""] }), _jsxs("button", { type: "button", className: smallPrimary, onClick: () => onAction("settle", bill.id), children: [_jsx(CheckCircle2, { className: "h-4 w-4" }), "Pay"] })] }, bill.id))), _jsxs("form", { onSubmit: bindSubmit("add-bill", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full", children: [_jsx("p", { className: "text-sm font-medium", children: "New bill" }), _jsx(Field, { label: "Name", children: _jsx("input", { name: "name", placeholder: "Rent", required: true, className: inputClass }) }), _jsx(Field, { label: "Amount", children: _jsx("input", { name: "amount", placeholder: "40.00", required: true, className: inputClass }) }), _jsx(Field, { label: "Due day of month", children: _jsx("input", { name: "dueDay", type: "number", min: 1, max: 31, placeholder: "10", required: true, className: inputClass }) }), _jsx(Field, { label: "End month (optional)", children: _jsx("input", { name: "endMonth", type: "month", className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add bill" })] })] })] }) }));
}
export function LoansScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const loans = home.settle.filter((item) => item.detail.startsWith("Loan"));
    return (_jsx(PlanFrame, { active: "/plan/loans", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Monthly loans", subtitle: "Fixed payments such as an apartment or car loan." }), _jsxs("section", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [loans.length === 0 ? _jsx(Empty, { hint: "Add your apartment loan" }) : null, loans.map((loan) => (_jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "font-medium text-ink", children: loan.label }), _jsxs("p", { className: "text-sm text-muted", children: [loan.detail, loan.amount != null ? ` · ${money(loan.amount)}` : ""] }), _jsxs("button", { type: "button", className: smallPrimary, onClick: () => onAction("pay-loan", loan.id), children: [_jsx(CheckCircle2, { className: "h-4 w-4" }), "Pay"] })] }, loan.id))), _jsxs("form", { onSubmit: bindSubmit("add-loan", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full", children: [_jsx("p", { className: "text-sm font-medium", children: "New loan" }), _jsx(Field, { label: "Name", children: _jsx("input", { name: "name", placeholder: "Apartment", required: true, className: inputClass }) }), _jsx(Field, { label: "Monthly amount", children: _jsx("input", { name: "monthlyAmount", placeholder: "500.00", required: true, className: inputClass }) }), _jsx(Field, { label: "Start month", children: _jsx("input", { name: "startMonth", type: "month", required: true, className: inputClass }) }), _jsx(Field, { label: "End month", children: _jsx("input", { name: "endMonth", type: "month", required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add loan" })] })] })] }) }));
}
export function DebtsScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const owed = home.debts.reduce((sum, debt) => sum + debt.left, 0);
    const settled = home.debts.reduce((sum, debt) => sum + Math.max(0, debt.borrowed - debt.left), 0);
    return (_jsx(PlanFrame, { active: "/plan/debts", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "People you owe", subtitle: "One running balance per person.", action: _jsxs("button", { type: "button", className: primaryBtn, onClick: () => onAction("borrow"), children: [_jsx(Plus, { className: "h-4 w-4" }), "Borrow from person"] }) }), _jsxs("p", { className: "text-sm text-muted", children: ["For fixed monthly bank or apartment loans, open", " ", _jsx("button", { type: "button", className: "font-medium text-ink underline", onClick: () => onNavigate("/plan/loans"), children: "Monthly loans" }), "."] }), _jsxs("section", { className: "grid grid-cols-3 gap-3", children: [_jsx(Stat, { label: "Still owed", value: money(owed) }), _jsx(Stat, { label: "People", value: String(home.debts.length) }), _jsx(Stat, { label: "Settled", value: money(settled), tone: "ok" })] }), home.debts.length === 0 ? _jsx(Empty, { hint: "Borrow from someone and the balance shows here." }) : null, _jsx("div", { className: "grid gap-3 lg:grid-cols-2", children: home.debts.map((debt) => {
                        const paid = Math.max(0, debt.borrowed - debt.left);
                        const percent = debt.borrowed > 0 ? Math.min(100, Math.round((paid / debt.borrowed) * 100)) : 0;
                        return (_jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { className: "flex items-start justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "truncate text-base font-semibold text-ink", children: debt.person }), _jsxs("p", { className: "mt-0.5 text-xs text-muted", children: ["Borrowed ", money(debt.borrowed)] })] }), _jsxs("div", { className: "text-right", children: [_jsx("p", { className: "tabular text-lg font-semibold text-ink", children: money(debt.left) }), _jsx("p", { className: "text-[11px] text-muted", children: "still owed" })] })] }), paid > 0 ? (_jsx("div", { className: "h-1.5 overflow-hidden rounded-full bg-surface", children: _jsx("div", { className: "h-full rounded-full bg-ok", style: { width: `${percent}%` } }) })) : null, _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsxs("button", { type: "button", className: smallPrimary, onClick: () => onAction("settle-debt", debt.id), children: [_jsx(CheckCircle2, { className: "h-4 w-4" }), "Settle"] }), _jsxs("button", { type: "button", className: smallSecondary, onClick: () => onAction("borrow", debt.id), children: [_jsx(Plus, { className: "h-4 w-4" }), "Borrow more"] })] })] }, debt.id));
                    }) })] }) }));
}
export function CardsScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const cards = home.settle.filter((item) => item.detail.startsWith("Card"));
    return (_jsx(PlanFrame, { active: "/plan/cards", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Credit cards", subtitle: "Cards and open cycles waiting to be paid." }), _jsxs("section", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [cards.length === 0 ? _jsx(Empty, { hint: "Add a card to track its payoff day and balance." }) : null, cards.map((card) => (_jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { className: "flex items-start justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: card.label }), _jsxs("p", { className: "text-sm text-muted", children: [card.detail, card.amount != null ? ` · ${money(card.amount)}` : ""] })] }), _jsx(CreditCard, { className: "h-5 w-5 text-muted" })] }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("pay-card", card.id), children: "Pay card" })] }, card.id))), _jsxs("form", { onSubmit: bindSubmit("add-card", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full", children: [_jsx("p", { className: "text-sm font-medium", children: "New card" }), _jsx(Field, { label: "Name", children: _jsx("input", { name: "name", placeholder: "Visa", required: true, className: inputClass }) }), _jsx(Field, { label: "Payoff day", children: _jsx("input", { name: "payoffDay", type: "number", min: 1, max: 31, placeholder: "15", required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add card" })] })] })] }) }));
}
export function ForecastsScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const rows = home.comingUp.filter((item) => item.label !== home.forecast?.name && !item.id.startsWith("bill-") && !isInvoiceRenewal(item) && !isServiceRenewal(item));
    return (_jsx(PlanFrame, { active: "/plan/forecasts", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Future costs", subtitle: "Upcoming costs to set money aside for." }), _jsxs("section", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [!home.forecast && rows.length === 0 ? _jsx(Empty, { hint: "Add a future cost to save toward" }) : null, home.forecast ? (_jsxs("div", { className: "space-y-2 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "font-medium text-ink", children: home.forecast.name }), _jsx("p", { className: "text-sm text-muted", children: home.forecast.sentence }), _jsx("button", { type: "button", className: smallSecondary, onClick: () => onAction("edit-forecast", home.forecast?.name), children: "Edit forecast" })] })) : null, rows.map((item) => (_jsxs("div", { className: "rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "font-medium text-ink", children: item.label }), _jsxs("p", { className: "text-sm text-muted", children: [item.when, " \u00B7 ", money(item.amount)] })] }, item.id))), _jsxs("form", { onSubmit: bindSubmit("add-forecast", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4 lg:col-span-full", children: [_jsx("p", { className: "text-sm font-medium", children: "New forecast" }), _jsx(Field, { label: "Name", children: _jsx("input", { name: "name", placeholder: "School fees", required: true, className: inputClass }) }), _jsx(Field, { label: "Amount", children: _jsx("input", { name: "amount", placeholder: "1200.00", required: true, className: inputClass }) }), _jsx(Field, { label: "Month", children: _jsx("input", { name: "month", type: "month", required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add forecast" })] })] })] }) }));
}
export function BusinessesScreen({ onNavigate, onAction }) {
    return (_jsx(PlanFrame, { active: "/plan/businesses", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Businesses", subtitle: "Side businesses used when logging income and spend." }), _jsx(Empty, { hint: "Add a business for work income and expenses" }), _jsxs("form", { onSubmit: bindSubmit("add-business", onAction), className: "flex max-w-lg gap-2", children: [_jsx("input", { name: "name", placeholder: "Domain sales", required: true, className: cn(inputClass, "min-w-0 flex-1") }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add" })] })] }) }));
}
export function CategoriesScreen({ onNavigate, onAction }) {
    return (_jsx(PlanFrame, { active: "/plan/categories", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Categories", subtitle: "Spending labels for family and business expenses." }), _jsxs("form", { onSubmit: bindSubmit("add-category", onAction), className: "grid max-w-lg gap-2 sm:grid-cols-[1fr_auto_auto]", children: [_jsx("input", { name: "name", placeholder: "New category", required: true, className: inputClass }), _jsxs("select", { name: "kind", className: "h-11 rounded-xl border border-line bg-card px-3 text-sm", defaultValue: "FAMILY", children: [_jsx("option", { value: "FAMILY", children: "Family" }), _jsx("option", { value: "BUSINESS", children: "Business" })] }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add" })] })] }) }));
}
export function MoneyScreen({ home, route = "/money", onNavigate, onAction }) {
    const money = moneyOf(home);
    const savings = pathOf(route).startsWith("/savings") || route.includes("tab=savings");
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("header", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-2xl font-semibold", children: "Money" }), _jsx("p", { className: "text-sm text-muted", children: "Accounts and wallets are what you spend from. Savings stays aside until you move it into an account." })] }), _jsxs("nav", { className: "flex gap-2", "aria-label": "Money", children: [_jsx("button", { type: "button", onClick: () => onNavigate("/money"), className: cn("rounded-full px-3 py-1.5 text-sm font-medium", savings ? "border border-line bg-card text-ink" : "bg-ink text-on-ink"), children: "Accounts" }), _jsx("button", { type: "button", onClick: () => onNavigate("/money?tab=savings"), className: cn("rounded-full px-3 py-1.5 text-sm font-medium", savings ? "bg-ink text-on-ink" : "border border-line bg-card text-ink"), children: "Savings" })] })] }), savings ? (_jsxs("section", { className: "space-y-4", children: [_jsxs("div", { className: "rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "text-xs font-semibold uppercase tracking-wide text-muted", children: "Position" }), _jsx("p", { className: "tabular mt-2 text-3xl font-semibold text-ink", children: money(home.position) }), _jsx("p", { className: "mt-2 text-sm text-muted", children: "Cash + savings \u2212 cards \u2212 debts \u2212 loans" })] }), _jsx(Empty, { hint: "Savings stays aside until you move it into an account." }), _jsxs("button", { type: "button", className: primaryBtn, onClick: () => onAction("add-savings"), children: [_jsx(Plus, { className: "h-4 w-4" }), "Add savings"] })] })) : (_jsxs("section", { className: "space-y-6", children: [_jsxs("div", { className: "rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "text-xs font-semibold uppercase tracking-wide text-muted", children: "Cash" }), _jsx("p", { className: "tabular mt-2 text-3xl font-semibold text-ok-text", children: money(home.cash) })] }), home.places.length === 0 ? _jsx(Empty, { hint: "Add an account to hold cash." }) : null, home.places.length > 0 ? (_jsx("ul", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: home.places.map((place) => (_jsx("li", { children: _jsxs("button", { type: "button", onClick: () => onNavigate(`/activity?place=${place.id}`), className: "flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface", children: [_jsx("span", { className: cn("truncate", place.yours ? "font-medium text-ink" : "text-muted"), children: place.name }), _jsx("span", { className: "tabular text-ink", children: money(place.balance) })] }) }, place.id))) })) : null, home.places.length >= 2 ? (_jsxs("form", { onSubmit: bindSubmit("move-money", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx("p", { className: "text-sm font-medium", children: "Move money" }), _jsx(Field, { label: "From", children: _jsx("select", { name: "from", className: inputClass, defaultValue: home.places[0]?.id, children: home.places.map((place) => _jsx("option", { value: place.id, children: place.name }, place.id)) }) }), _jsx(Field, { label: "To", children: _jsx("select", { name: "to", className: inputClass, defaultValue: home.places[1]?.id, children: home.places.map((place) => _jsx("option", { value: place.id, children: place.name }, place.id)) }) }), _jsx(Field, { label: "Amount", children: _jsx("input", { name: "amount", placeholder: "25.00", required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Move" })] })) : null, _jsxs("button", { type: "button", className: smallSecondary, onClick: () => onAction("add-account"), children: [_jsx(Plus, { className: "h-4 w-4" }), "Add account"] })] }))] }));
}
export function InvoicesScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const [tab, setTab] = useState("all");
    const [query, setQuery] = useState("");
    const overdueCount = home.invoices.filter((invoice) => invoice.overdue).length;
    const outstanding = home.invoices.reduce((sum, invoice) => sum + invoice.remainder, 0);
    const needle = query.trim().toLowerCase();
    const rows = home.invoices.filter((invoice) => {
        if (tab === "overdue" && !invoice.overdue)
            return false;
        if (!needle)
            return true;
        return invoice.customer.toLowerCase().includes(needle) || invoice.number.toLowerCase().includes(needle);
    });
    return (_jsx(WorkFrame, { active: "/work/invoices", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Invoices", subtitle: "Collect open balances in one click or issue a new invoice.", action: _jsxs("button", { type: "button", className: primaryBtn, onClick: () => onAction("new-invoice"), children: [_jsx(Plus, { className: "h-4 w-4" }), "New invoice"] }) }), _jsxs("section", { className: "grid grid-cols-3 gap-3", children: [_jsx(Stat, { label: "Outstanding", value: money(outstanding) }), _jsx(Stat, { label: "Open", value: String(home.invoices.length) }), _jsx(Stat, { label: "Overdue", value: String(overdueCount), tone: overdueCount > 0 ? "short" : "ink" })] }), home.invoices.length === 0 ? _jsx(Empty, { hint: "Open invoices show here until they are paid." }) : null, home.invoices.length > 0 ? (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [_jsx("div", { className: "flex flex-wrap gap-1.5", children: ([{ id: "all", label: `All open (${home.invoices.length})` }, { id: "overdue", label: `Overdue (${overdueCount})` }]).map((item) => (_jsx("button", { type: "button", onClick: () => setTab(item.id), className: cn("rounded-full px-3 py-1.5 text-xs font-medium", tab === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) }), _jsxs("div", { className: "relative w-full sm:w-64", children: [_jsx(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" }), _jsx("input", { value: query, onChange: (event) => setQuery(event.target.value), placeholder: "Search customer or INV-#", className: "h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm" })] })] })) : null, rows.length === 0 && home.invoices.length > 0 ? _jsx(Empty, { hint: "Nothing matches this filter." }) : null, _jsx("div", { className: "grid gap-3 lg:grid-cols-2", children: rows.map((invoice) => (_jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { className: "flex items-start justify-between gap-3", children: [_jsxs("div", { className: "min-w-0", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("p", { className: "truncate font-medium text-ink", children: invoice.customer }), invoice.overdue ? _jsx("span", { className: "rounded-full bg-short/10 px-2 py-0.5 text-[10px] font-semibold text-short-text", children: "Overdue" }) : null] }), _jsxs("p", { className: "text-sm text-muted", children: [invoice.number, " \u00B7 due ", invoice.dueDate] })] }), _jsx("p", { className: "tabular text-sm font-semibold text-ink", children: money(invoice.remainder) })] }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("settle-invoice", invoice.id), children: "Settle" }), _jsx("button", { type: "button", className: smallGhost, onClick: () => onAction("void-invoice", invoice.id), children: "Void" })] })] }, invoice.id))) })] }) }));
}
export function RenewalsScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const invoiceRenewals = home.comingUp.filter((item) => isInvoiceRenewal(item));
    const services = home.comingUp.filter((item) => isServiceRenewal(item));
    return (_jsx(WorkFrame, { active: "/work/renewals", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Renewals", subtitle: "Upcoming domain, email, and hosting renewals." }), _jsxs("section", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx("h2", { className: "text-lg font-semibold", children: "Invoice renewals" }), _jsx("p", { className: "text-sm text-muted", children: "Yearly invoices that were paid. Re-issue each one when its date comes up." })] }), _jsxs("div", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [invoiceRenewals.length === 0 ? _jsx(Empty, { hint: "Tick Repeat every year when you create an invoice. Once it is fully paid, its reminder for next year shows here." }) : null, invoiceRenewals.map((item) => (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: item.label }), _jsxs("p", { className: "text-sm text-muted", children: ["Renews ", item.when, " \u00B7 ", money(item.amount)] })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("button", { type: "button", className: smallGhost, onClick: () => onAction("dismiss-renewal", item.id), children: "Stop repeating" }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("reissue-invoice", item.id), children: "Re-issue invoice" })] })] }, item.id)))] })] }), _jsxs("section", { className: "space-y-3", children: [_jsx("h2", { className: "text-lg font-semibold", children: "Service renewals" }), _jsxs("div", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [services.length === 0 ? _jsx(Empty, { hint: "Add a customer and a renewal service" }) : null, services.map((item) => (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: item.label }), _jsxs("p", { className: "text-sm text-muted", children: ["Renews ", item.when, " \u00B7 ", money(item.amount)] })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("button", { type: "button", className: smallSecondary, onClick: () => onAction("whatsapp-renewal", item.id), children: "Send WhatsApp" }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("invoice-service", item.id), children: "Invoice" })] })] }, item.id)))] })] })] }) }));
}
export function CustomersScreen({ home, onNavigate, onAction }) {
    const money = moneyOf(home);
    const grouped = new Map();
    for (const invoice of home.invoices) {
        const row = grouped.get(invoice.customer) ?? { name: invoice.customer, remainder: 0, count: 0 };
        row.remainder += invoice.remainder;
        row.count += 1;
        grouped.set(invoice.customer, row);
    }
    const customers = [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
    return (_jsx(WorkFrame, { active: "/work/customers", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Customers", subtitle: "People and companies you invoice, with their services." }), _jsxs("section", { className: "grid gap-3 lg:grid-cols-2 xl:grid-cols-3", children: [customers.length === 0 ? _jsx(Empty, { hint: "Add a customer before you send an invoice." }) : null, customers.map((customer) => (_jsxs("div", { className: "rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { className: "flex items-start justify-between gap-2", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: customer.name }), _jsxs("p", { className: "text-sm text-muted", children: [customer.count, " open invoice", customer.count === 1 ? "" : "s"] })] }), _jsxs("p", { className: cn("text-sm font-medium", customer.remainder > 0 ? "text-short-text" : "text-muted"), children: ["Balance ", money(customer.remainder)] })] }), _jsx("button", { type: "button", className: `${smallSecondary} mt-3`, onClick: () => onAction("add-service", customer.name), children: "Add service" })] }, customer.name)))] }), _jsxs("form", { onSubmit: bindSubmit("add-customer", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4", children: [_jsx("p", { className: "text-sm font-medium", children: "New customer" }), _jsx(Field, { label: "Name", children: _jsx("input", { name: "name", required: true, className: inputClass }) }), _jsx(Field, { label: "Phone", children: _jsx("input", { name: "phone", className: inputClass }) }), _jsx(Field, { label: "Email", children: _jsx("input", { name: "email", type: "email", className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add customer" })] })] }) }));
}
export function SettledScreen({ onNavigate, onAction }) {
    return (_jsx(WorkFrame, { active: "/work/settled", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Paid and void", subtitle: "Settled invoices and receipt links." }), _jsx(Empty, { hint: "Settled invoices show here" }), _jsx("button", { type: "button", className: smallSecondary, onClick: () => {
                        onAction("open-invoices");
                        onNavigate("/work/invoices");
                    }, children: "Review open invoices" })] }) }));
}
export function PricesScreen({ onNavigate, onAction }) {
    return (_jsx(WorkFrame, { active: "/work/prices", onNavigate: onNavigate, children: _jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Price list", subtitle: "Default prices for invoice line categories." }), _jsxs("form", { onSubmit: bindSubmit("add-price", onAction), className: "grid max-w-lg gap-2 rounded-2xl border border-dashed border-line p-4", children: [_jsx(Field, { label: "Add category", children: _jsx("input", { name: "name", placeholder: "Category name", required: true, className: inputClass }) }), _jsx(Field, { label: "Default price", children: _jsx("input", { name: "defaultPrice", placeholder: "25.00", required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Add category" })] })] }) }));
}
export function ReportsScreen({ home, route = "/reports", onNavigate, onAction }) {
    const money = moneyOf(home);
    const active = activeHref(pathOf(route), REPORT_LINKS);
    const [range, setRange] = useState("this_month");
    const ranges = [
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
    return (_jsxs("div", { children: [_jsx(SectionTabs, { items: REPORT_LINKS, active: active, onNavigate: onNavigate }), _jsxs("div", { className: "space-y-6", children: [_jsxs("header", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: "Reports" }), _jsx("p", { className: "text-sm text-muted", children: "Leftover matches Home. Figures are the current books snapshot." })] }), _jsx("div", { className: "flex flex-wrap gap-1.5", children: ranges.map((item) => (_jsx("button", { type: "button", "aria-pressed": range === item.id, onClick: () => {
                                        setRange(item.id);
                                        onAction("report-range", item.id);
                                    }, className: cn("rounded-full px-3 py-1.5 text-sm font-medium", range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) })] }), active === "/reports" ? (_jsxs("div", { className: "space-y-6", children: [_jsxs("section", { className: "grid gap-3 sm:grid-cols-2 xl:grid-cols-4", children: [_jsx(Stat, { label: "Cash", value: money(home.cash), tone: "ok" }), _jsx(Stat, { label: "Safe to spend", value: money(home.safe), tone: home.safe < 0 ? "short" : "ink" }), _jsx(Stat, { label: "Still owe", value: money(home.owed) }), _jsx(Stat, { label: "Position", value: money(home.position), tone: home.position < 0 ? "short" : "ok" })] }), _jsx(CategoryPeriodReport, { rows: incomeRows, currency: home.currency, range: range, title: "Income by month or year", description: "Pick a kind such as Freelance and see how much you made across months or years.", empty: "No income in this range.", pickerLabel: "Kind", preferredName: "Freelance" }), _jsx(CategoryPeriodReport, { rows: spendingRows, currency: home.currency, range: range })] })) : null, active === "/reports/cashflow" ? (_jsxs("section", { className: "space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: "Accounts" }), home.places.length === 0 ? _jsx(Empty, { hint: "Add an account to see cashflow." }) : (_jsx("ul", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: home.places.map((place) => (_jsxs("li", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsx("span", { className: "font-medium text-ink", children: place.name }), _jsx("span", { className: "tabular", children: money(place.balance) })] }, place.id))) }))] })) : null, active === "/reports/income" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(CategoryPeriodReport, { rows: incomeRows, currency: home.currency, range: range, title: "Income by month or year", description: "Pick a kind such as Freelance and see how much you made across months or years.", empty: "No income in this range.", pickerLabel: "Kind", preferredName: "Freelance" }), _jsx(ActivityBlock, { title: "Income", rows: income, empty: "No income in the latest activity.", money: money })] })) : null, active === "/reports/spending" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(CategoryPeriodReport, { rows: spendingRows, currency: home.currency, range: range }), _jsx(ActivityBlock, { title: "Spending", rows: spending, empty: "No spending in the latest activity.", money: money })] })) : null, active === "/reports/invoices" ? (_jsxs("section", { className: "space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: "Open invoices" }), home.invoices.length === 0 ? _jsx(Empty, { hint: "No open invoices." }) : (_jsx("div", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: home.invoices.map((invoice) => (_jsxs("div", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: invoice.customer }), _jsxs("p", { className: "text-xs text-muted", children: [invoice.number, " \u00B7 due ", invoice.dueDate] })] }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("settle-invoice", invoice.id), children: money(invoice.remainder) })] }, invoice.id))) }))] })) : null, active === "/reports/savings" ? (_jsxs("section", { className: "grid gap-3 sm:grid-cols-2", children: [_jsx(Stat, { label: "Position", value: money(home.position), tone: home.position < 0 ? "short" : "ok" }), _jsx(Stat, { label: "Safe to spend", value: money(home.safe), tone: home.safe < 0 ? "short" : "ink" }), _jsx("button", { type: "button", className: smallSecondary, onClick: () => onNavigate("/money?tab=savings"), children: "Open savings" })] })) : null, active === "/reports/obligations" ? (_jsxs("section", { className: "space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: "Still to pay" }), home.settle.length === 0 && home.debts.length === 0 ? _jsx(Empty, { hint: "Nothing outstanding." }) : (_jsxs("div", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: [home.settle.map((item) => (_jsxs("div", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: item.label }), _jsx("p", { className: "text-xs text-muted", children: item.detail })] }), _jsx("span", { className: "tabular", children: item.amount != null ? money(item.amount) : "—" })] }, item.id))), home.debts.map((debt) => (_jsxs("div", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: debt.person }), _jsxs("p", { className: "text-xs text-muted", children: ["Borrowed ", money(debt.borrowed)] })] }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("settle-debt", debt.id), children: money(debt.left) })] }, debt.id)))] }))] })) : null] })] }));
}
function ActivityBlock({ title, rows, empty, money, }) {
    return (_jsxs("section", { className: "space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: title }), rows.length === 0 ? _jsx(Empty, { hint: empty }) : (_jsx("div", { className: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card", children: rows.map((row) => (_jsxs("div", { className: "flex items-center justify-between gap-3 px-4 py-3", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate font-medium text-ink", children: row.label }), _jsx("p", { className: "text-xs text-muted", children: row.detail })] }), _jsxs("p", { className: cn("tabular text-sm font-semibold", row.positive ? "text-ok-text" : "text-ink"), children: [row.positive ? "+" : "−", money(row.amount)] })] }, row.id))) }))] }));
}
export function SettingsScreen({ home, route = "/settings/profile", onNavigate, onAction, displayName = "You", }) {
    const path = pathOf(route);
    const active = activeHref(path === "/settings" ? "/settings/profile" : path, SETTINGS_LINKS);
    const payslips = home.settle.filter((item) => isPayslip(item));
    const money = moneyOf(home);
    return (_jsxs("div", { children: [_jsx(SectionTabs, { items: SETTINGS_LINKS, active: active, onNavigate: onNavigate }), active === "/settings/profile" ? (_jsxs("div", { className: "space-y-8", children: [_jsx(PageHeader, { title: "Profile", subtitle: "Manage your name, password, and app preferences." }), _jsxs("form", { onSubmit: bindSubmit("save-profile", onAction), className: "grid max-w-lg gap-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsx(Field, { label: "Name", children: _jsx("input", { name: "displayName", defaultValue: displayName, required: true, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Save profile" })] }), _jsxs("section", { className: "max-w-lg space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: "Password & security" }), _jsx("p", { className: "text-sm text-muted", children: "Changing your password signs out other devices." }), _jsx("button", { type: "button", className: smallSecondary, onClick: () => onAction("change-password"), children: "Change password" })] }), _jsxs("section", { className: "max-w-lg space-y-3", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: "Appearance & app" }), _jsxs("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium", children: "Theme" }), _jsx("p", { className: "mt-0.5 text-sm text-muted", children: "Light, dark, or match your device." })] }), _jsx(ThemeToggle, {})] })] }), _jsx("section", { className: "max-w-lg border-t border-line pt-6", children: _jsx("button", { type: "button", className: smallSecondary, onClick: () => onAction("sign-out"), children: "Sign out" }) })] })) : null, active === "/settings/household" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Household", subtitle: home.householdName }), _jsxs("form", { onSubmit: bindSubmit("save-household", onAction), className: "grid max-w-lg gap-3", children: [_jsx(Field, { label: "Household name", children: _jsx("input", { name: "householdName", defaultValue: home.householdName, required: true, className: inputClass }) }), _jsx(Field, { label: "Books currency", children: _jsx("input", { name: "currency", defaultValue: home.currency, required: true, maxLength: 8, className: inputClass }) }), _jsx("button", { type: "submit", className: primaryBtn, children: "Save household" })] }, `${home.householdName}-${home.currency}`)] })) : null, active === "/settings/money" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Money", subtitle: `Books currency ${home.currency}. Cash on hand ${money(home.cash)}.` }), _jsx("button", { type: "button", className: primaryBtn, onClick: () => onAction("edit-money-settings"), children: "Edit money settings" }), _jsx("button", { type: "button", className: smallSecondary, onClick: () => onNavigate("/money"), children: "Open accounts" })] })) : null, active === "/settings/payslip" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Payslip", subtitle: "Record salary when the month is ready to settle." }), payslips.length === 0 ? _jsx(Empty, { hint: "Add a payslip template so salary can be recorded each month." }) : null, _jsx("div", { className: "space-y-2", children: payslips.map((item) => (_jsxs("div", { className: "flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 shadow-card", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-ink", children: item.label }), _jsx("p", { className: "text-xs text-muted", children: item.detail })] }), _jsx("button", { type: "button", className: smallPrimary, onClick: () => onAction("record-payslip", item.id), children: "Record" })] }, item.id))) }), _jsx("button", { type: "button", className: primaryBtn, onClick: () => onAction("add-payslip"), children: "Add payslip" })] })) : null, active === "/settings/invoices" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Invoices", subtitle: "Brand and defaults used when you issue an invoice." }), _jsx("button", { type: "button", className: primaryBtn, onClick: () => onAction("edit-invoice-settings"), children: "Edit invoice settings" })] })) : null, active === "/settings/app" ? (_jsxs("div", { className: "space-y-6", children: [_jsx(PageHeader, { title: "Connect an app", subtitle: "Show a code so a phone can open these books." }), _jsx("button", { type: "button", className: primaryBtn, onClick: () => onAction("connect-app"), children: "Show pairing code" })] })) : null] }));
}
