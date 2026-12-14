"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarRange, ChartColumn, Home, LayoutGrid, List, Plus, Settings, User, Wallet, X, } from "lucide-react";
import { cn } from "./cn.js";
import { canAccessPlan, canAccessReports, canAccessSavings, canAccessWork, } from "../roles.js";
import { ThemeToggle } from "./theme-toggle.js";
const tabs = [
    { href: "/", label: "Home", icon: Home, show: () => true },
    { href: "/activity", label: "Activity", icon: List, show: () => true },
    { href: "/plan", label: "Plan", icon: CalendarRange, show: canAccessPlan },
    { href: "/money", label: "Money", icon: Wallet, show: canAccessSavings },
    { href: "/work", label: "Work", icon: BriefcaseBusiness, show: canAccessWork },
    { href: "/reports", label: "Reports", icon: ChartColumn, show: canAccessReports },
];
function pathOf(route) {
    const path = route.split(/[?#]/)[0] || "/";
    if (path.length > 1 && path.endsWith("/"))
        return path.slice(0, -1);
    return path || "/";
}
function matches(path, href) {
    if (href === "/")
        return path === "/";
    return path === href || path.startsWith(`${href}/`);
}
function initialsFrom(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0)
        return "?";
    if (parts.length === 1)
        return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
function NavButton({ href, label, icon: Icon, active, layout, onNavigate, }) {
    if (layout === "side") {
        return (_jsxs("button", { type: "button", onClick: () => onNavigate(href), "aria-current": active ? "page" : undefined, className: cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors", active ? "bg-ink text-on-ink shadow-sm" : "text-muted hover:bg-card hover:text-ink"), children: [_jsx(Icon, { className: cn("h-5 w-5 shrink-0", active && "stroke-[2.25]") }), label] }));
    }
    return (_jsxs("button", { type: "button", onClick: () => onNavigate(href), "aria-current": active ? "page" : undefined, className: cn("flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors", active ? "text-ink" : "text-muted"), children: [_jsx(Icon, { className: cn("h-5 w-5", active && "stroke-[2.25]") }), label] }));
}
function MenuButton({ href, label, icon: Icon, wide, onPick, }) {
    return (_jsxs("button", { type: "button", onClick: () => onPick(href), className: cn("flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-left text-sm font-medium text-ink shadow-card", wide && "col-span-2"), children: [_jsx(Icon, { className: "h-5 w-5 text-muted" }), label] }));
}
export function AppShell({ route, onNavigate, onAdd, onLock, role, userProfile, children, }) {
    const [moreOpen, setMoreOpen] = useState(false);
    const path = pathOf(route);
    const visible = tabs.filter((tab) => tab.show(role));
    const settingsActive = matches(path, "/settings");
    const isMoreActive = matches(path, "/plan") ||
        matches(path, "/money") ||
        matches(path, "/savings") ||
        matches(path, "/reports") ||
        settingsActive;
    const initials = initialsFrom(userProfile.displayName);
    const hasAdultSections = canAccessWork(role) || canAccessPlan(role);
    useEffect(() => {
        if (!moreOpen)
            return;
        const onKey = (event) => {
            if (event.key === "Escape")
                setMoreOpen(false);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [moreOpen]);
    function pick(next) {
        setMoreOpen(false);
        onNavigate(next);
    }
    return (_jsxs("div", { className: "min-h-dvh bg-surface text-ink", children: [_jsxs("div", { className: "mx-auto flex min-h-dvh w-full", children: [_jsxs("aside", { className: "sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-card px-3 py-5 lg:flex", children: [_jsxs("div", { className: "mb-5 px-3", children: [_jsx("p", { className: "text-[11px] font-semibold uppercase tracking-wider text-muted", children: "Family Finance" }), _jsx("p", { className: "mt-0.5 truncate text-sm font-semibold text-ink", children: userProfile.householdName })] }), _jsxs("nav", { className: "flex flex-1 flex-col gap-1", children: [visible.map((tab) => (_jsx(NavButton, { href: tab.href, label: tab.label, icon: tab.icon, active: matches(path, tab.href), layout: "side", onNavigate: onNavigate }, tab.href))), _jsx("div", { className: "mt-3", children: _jsxs("button", { type: "button", onClick: onAdd, "aria-label": "Add", className: "inline-flex h-11 w-full items-center justify-start gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90", children: [_jsx(Plus, { className: "h-5 w-5" }), "Add"] }) })] }), _jsxs("div", { className: "mt-auto space-y-3 border-t border-line pt-4", children: [_jsxs("button", { type: "button", onClick: () => onNavigate("/settings/profile"), className: cn("flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors", settingsActive ? "bg-ink text-on-ink" : "text-ink hover:bg-surface"), children: [_jsx("span", { className: cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold", settingsActive ? "bg-on-ink/20 text-on-ink" : "border border-line bg-surface text-ink"), children: initials }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "truncate text-sm font-medium leading-tight", children: userProfile.displayName }), _jsx("p", { className: cn("truncate text-[11px]", settingsActive ? "text-on-ink/75" : "text-muted"), children: "Profile & settings" })] }), _jsx(Settings, { className: "h-4 w-4 shrink-0 opacity-70" })] }), _jsx("div", { className: "px-1", children: _jsx(ThemeToggle, { className: "w-full justify-between" }) })] })] }), _jsxs("div", { className: "flex min-w-0 flex-1 flex-col", children: [_jsxs("header", { className: "sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-card/95 px-4 py-2.5 backdrop-blur lg:hidden", children: [_jsx("button", { type: "button", onClick: () => onNavigate("/"), className: "min-w-0 text-left", children: _jsx("p", { className: "truncate text-sm font-semibold text-ink", children: userProfile.householdName }) }), _jsxs("div", { className: "flex items-center gap-2", children: [onLock ? (_jsx("button", { type: "button", onClick: onLock, className: "inline-flex h-9 items-center justify-center rounded-xl border border-line bg-card px-3 text-xs font-medium text-ink", children: "Lock" })) : null, _jsxs("button", { type: "button", onClick: () => onNavigate("/settings/profile"), className: cn("inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition", settingsActive ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink"), "aria-label": "Profile and settings", children: [_jsx("span", { className: "flex h-5 w-5 items-center justify-center rounded-full bg-ink/10 text-[10px] font-semibold", children: initials }), _jsx("span", { className: "max-w-[7rem] truncate", children: userProfile.displayName })] })] })] }), _jsx("main", { className: "mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(7rem+var(--safe-bottom,0px))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8", children: children }), _jsx("nav", { className: "ff-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur lg:hidden", children: _jsxs("div", { className: "mx-auto flex w-full max-w-lg items-end justify-between gap-1 px-2 pt-1.5", children: [_jsx(NavButton, { href: "/", label: "Home", icon: Home, active: path === "/", layout: "bottom", onNavigate: onNavigate }), _jsx(NavButton, { href: "/activity", label: "Activity", icon: List, active: matches(path, "/activity"), layout: "bottom", onNavigate: onNavigate }), _jsx("div", { className: "flex flex-1 justify-center", children: _jsx("button", { type: "button", onClick: onAdd, "aria-label": "Add", className: "-mt-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ink text-on-ink shadow-lg", children: _jsx(Plus, { className: "h-6 w-6" }) }) }), canAccessWork(role) ? (_jsx(NavButton, { href: "/work/invoices", label: "Work", icon: BriefcaseBusiness, active: matches(path, "/work"), layout: "bottom", onNavigate: onNavigate })) : (_jsx(NavButton, { href: "/settings/profile", label: "Profile", icon: User, active: settingsActive, layout: "bottom", onNavigate: onNavigate })), hasAdultSections ? (_jsxs("button", { type: "button", onClick: () => setMoreOpen(true), className: cn("flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors", isMoreActive ? "text-ink" : "text-muted"), "aria-expanded": moreOpen, "aria-haspopup": "dialog", children: [_jsx(LayoutGrid, { className: cn("h-5 w-5", isMoreActive && "stroke-[2.25]") }), "More"] })) : null] }) })] })] }), moreOpen ? (_jsxs("div", { className: "fixed inset-0 z-50 lg:hidden", children: [_jsx("button", { type: "button", className: "absolute inset-0 bg-ink/40", "aria-label": "Close menu", onClick: () => setMoreOpen(false) }), _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-labelledby": "ff-more-title", className: "absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl", children: [_jsx("button", { type: "button", className: "absolute right-4 top-4 rounded-full p-1 text-muted hover:bg-card", onClick: () => setMoreOpen(false), "aria-label": "Close", children: _jsx(X, { className: "h-5 w-5" }) }), _jsxs("div", { className: "mb-4 flex flex-col gap-1 pr-8", children: [_jsx("h2", { id: "ff-more-title", className: "text-lg font-semibold text-ink", children: "Menu" }), _jsxs("p", { className: "text-sm text-muted", children: ["Jump to any section of ", userProfile.householdName, "."] })] }), _jsxs("div", { className: "grid grid-cols-2 gap-2.5", children: [canAccessPlan(role) ? (_jsxs(_Fragment, { children: [_jsx(MenuButton, { href: "/plan/bills", label: "Bills & Plan", icon: CalendarRange, onPick: pick }), _jsx(MenuButton, { href: "/plan/loans", label: "Loans & Debts", icon: CalendarRange, onPick: pick })] })) : null, canAccessSavings(role) ? (_jsx(MenuButton, { href: "/money", label: "Money & Savings", icon: Wallet, onPick: pick })) : null, canAccessReports(role) ? (_jsx(MenuButton, { href: "/reports", label: "Reports", icon: ChartColumn, onPick: pick })) : null, _jsx(MenuButton, { href: "/settings/profile", label: "Profile & Settings", icon: Settings, wide: true, onPick: pick })] }), _jsx("div", { className: "mt-4 border-t border-line pt-4", children: _jsx(ThemeToggle, { className: "w-full justify-between" }) })] })] })) : null] }));
}
