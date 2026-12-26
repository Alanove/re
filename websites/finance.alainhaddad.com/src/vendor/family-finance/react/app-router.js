"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { canAddIncome, canManageDebts } from "../roles.js";
import { AddSheet } from "./add-sheet.js";
import { MarkPayslipSheet } from "./mark-payslip-sheet.js";
import { HomeScreen } from "./home-screen.js";
import { AppShell } from "./shell.js";
import { ActivityScreen, BillsScreen, BusinessesScreen, CardsScreen, CategoriesScreen, CustomersScreen, DebtsScreen, ForecastsScreen, InvoicesScreen, LoansScreen, MoneyScreen, PricesScreen, RenewalsScreen, ReportsScreen, SettingsScreen, SettledScreen, } from "./section-screens.js";
function pathOf(route) {
    const path = route.split(/[?#]/)[0] || "/";
    if (path.length > 1 && path.endsWith("/"))
        return path.slice(0, -1);
    return path || "/";
}
export function FinanceWorkspace({ books, role = "OWNER", displayName = "You", onAdd, onLock, }) {
    const [route, setRoute] = useState("/");
    const [home, setHome] = useState(null);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);
    const [pending, setPending] = useState(true);
    const [attempt, setAttempt] = useState(0);
    const [addOpen, setAddOpen] = useState(false);
    const [addKey, setAddKey] = useState(0);
    const [opened, setOpened] = useState(0);
    const [payslipId, setPayslipId] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setPending(true);
        books
            .home()
            .then((view) => {
            if (cancelled)
                return;
            setHome(view);
            setOpened((value) => value + 1);
            setError(null);
        })
            .catch((err) => {
            if (cancelled)
                return;
            setError(err instanceof Error ? err.message : "Could not open the books.");
        })
            .finally(() => {
            if (!cancelled)
                setPending(false);
        });
        return () => {
            cancelled = true;
        };
    }, [books, attempt]);
    useEffect(() => {
        const path = pathOf(route);
        if (opened === 0 || (!path.startsWith("/activity") && !path.startsWith("/reports")))
            return;
        let cancelled = false;
        books
            .activity()
            .then((rows) => {
            if (cancelled)
                return;
            setHome((current) => (current ? { ...current, activity: rows } : current));
        })
            .catch(() => {
            /* Home already includes a short activity list. */
        });
        if (path.startsWith("/reports")) {
            books
                .spending()
                .then((rows) => {
                if (cancelled)
                    return;
                setHome((current) => (current ? { ...current, spending: rows } : current));
            })
                .catch(() => {
                /* Reports can still show the latest activity list. */
            });
            books
                .income()
                .then((rows) => {
                if (cancelled)
                    return;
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
    async function submitAdd(action, fields) {
        setNotice(null);
        const result = await books.runAction(action, fields);
        if (!result.ok)
            return result;
        setError(null);
        if (result.message)
            setNotice(result.message);
        try {
            setHome(await books.refreshHome());
            setAttempt((value) => value + 1);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not refresh the books.");
        }
        return result;
    }
    async function runAction(action, id) {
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
        if (result.message)
            setNotice(result.message);
        try {
            setHome(await books.refreshHome());
            setAttempt((value) => value + 1);
        }
        catch (err) {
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
    return (_jsxs(AppShell, { route: route, onNavigate: setRoute, onAdd: add, onLock: onLock, role: role, userProfile: profile, children: [home ? (_jsxs("div", { className: "space-y-4", children: [error ? _jsx("p", { className: "rounded-2xl border border-short/30 bg-card p-3 text-sm text-short-text", children: error }) : null, notice ? _jsx("p", { className: "rounded-2xl border border-line bg-card p-3 text-sm text-muted", children: notice }) : null, _jsx(WorkspaceScreen, { route: route, home: home, displayName: displayName, onNavigate: setRoute, onAction: (action, id) => void runAction(action, id) })] })) : error ? (_jsxs("div", { className: "rounded-2xl border border-short/30 bg-card p-4", children: [_jsx("p", { className: "text-sm text-short-text", children: error }), _jsx("button", { type: "button", className: "mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-on-ink", onClick: () => setAttempt((value) => value + 1), children: "Try again" })] })) : (_jsx("p", { className: "text-sm text-muted", "aria-busy": pending, children: "Opening the books\u2026" })), _jsx(MarkPayslipSheet, { open: Boolean(payslipId), settleId: payslipId ?? "", prompt: home?.settle.find((row) => row.id === payslipId)?.payslip ?? null, onClose: () => setPayslipId(null), onSubmit: async (payload) => {
                    const result = await books.runAction("mark-payslip", payload);
                    if (!result.ok)
                        return result;
                    setPayslipId(null);
                    setError(null);
                    if (result.message)
                        setNotice(result.message);
                    try {
                        setHome(await books.refreshHome());
                        setAttempt((value) => value + 1);
                    }
                    catch (err) {
                        setError(err instanceof Error ? err.message : "Could not refresh the books.");
                    }
                    return result;
                } }, payslipId ?? "payslip"), _jsx(AddSheet, { open: addOpen, onClose: () => setAddOpen(false), onSubmit: submitAdd, currency: home?.currency ?? "USD", places: (home?.places ?? []).map((place) => ({ id: place.id, name: place.name })), categories: (home?.categories ?? []).map((category) => ({ id: category.id, name: category.name })), debts: (home?.debts ?? []).map((debt) => ({ id: debt.id, person: debt.person })), canIncome: canAddIncome(role), canDebt: canManageDebts(role) }, addKey)] }));
}
function WorkspaceScreen({ route, home, displayName, onNavigate, onAction, }) {
    const path = pathOf(route);
    const shared = { home, route, onNavigate, onAction };
    if (path === "/")
        return _jsx(HomeScreen, { home: home, onNavigate: onNavigate, onAction: onAction });
    if (path.startsWith("/activity"))
        return _jsx(ActivityScreen, { ...shared });
    if (path.startsWith("/plan/loans"))
        return _jsx(LoansScreen, { ...shared });
    if (path.startsWith("/plan/debts"))
        return _jsx(DebtsScreen, { ...shared });
    if (path.startsWith("/plan/cards"))
        return _jsx(CardsScreen, { ...shared });
    if (path.startsWith("/plan/forecasts"))
        return _jsx(ForecastsScreen, { ...shared });
    if (path.startsWith("/plan/businesses"))
        return _jsx(BusinessesScreen, { ...shared });
    if (path.startsWith("/plan/categories"))
        return _jsx(CategoriesScreen, { ...shared });
    if (path.startsWith("/plan"))
        return _jsx(BillsScreen, { ...shared });
    if (path.startsWith("/money") || path.startsWith("/savings"))
        return _jsx(MoneyScreen, { ...shared });
    if (path.startsWith("/work/renewals"))
        return _jsx(RenewalsScreen, { ...shared });
    if (path.startsWith("/work/customers"))
        return _jsx(CustomersScreen, { ...shared });
    if (path.startsWith("/work/settled"))
        return _jsx(SettledScreen, { ...shared });
    if (path.startsWith("/work/prices"))
        return _jsx(PricesScreen, { ...shared });
    if (path.startsWith("/work"))
        return _jsx(InvoicesScreen, { ...shared });
    if (path.startsWith("/reports"))
        return _jsx(ReportsScreen, { ...shared });
    if (path.startsWith("/settings"))
        return _jsx(SettingsScreen, { ...shared, displayName: displayName });
    return _jsx(HomeScreen, { home: home, onNavigate: onNavigate, onAction: onAction });
}
