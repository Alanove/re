"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect } from "react";
const STYLE_ID = "ff-shared-frame";
const FRAME_CSS = `
:root { --keyboard-inset: 0px; --safe-top: env(safe-area-inset-top, 0px); --safe-right: env(safe-area-inset-right, 0px); --safe-bottom: env(safe-area-inset-bottom, 0px); --safe-left: env(safe-area-inset-left, 0px); --app-height: 100dvh; }
.ff-frame { min-height: var(--app-height); padding-top: var(--safe-top); padding-right: var(--safe-right); padding-left: var(--safe-left); }
.ff-bottom-nav, .ff-dock { bottom: var(--keyboard-inset, 0px) !important; padding-bottom: max(0.5rem, var(--safe-bottom, 0px)) !important; }
.ff-screen { box-sizing: border-box; min-height: var(--app-height); padding: calc(1.25rem + var(--safe-top)) 1rem calc(1.25rem + var(--keyboard-inset, 0px) + var(--safe-bottom, 0px)); font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; background: #f5f6f8; }
.ff-card { width: min(100%, 28rem); margin: 0 auto; background: #fff; border: 1px solid #e2e5eb; border-radius: 1.25rem; padding: 1.25rem; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05); }
.ff-card h1 { margin: 0; font-size: 1.5rem; }
.ff-card p.lead { margin: 0.35rem 0 1rem; color: #525866; font-size: 0.95rem; }
.ff-field { display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.75rem; }
.ff-field span { font-size: 0.8rem; font-weight: 600; }
.ff-field input, .ff-field select, .ff-field textarea { font: inherit; font-size: 1rem; border: 1px solid #e2e5eb; border-radius: 0.75rem; padding: 0.7rem 0.8rem; background: #fff; color: inherit; }
.ff-actions { display: flex; flex-direction: column; gap: 0.6rem; margin-top: 0.5rem; }
.ff-btn { appearance: none; border: 0; border-radius: 999px; min-height: 48px; padding: 0.75rem 1rem; font: inherit; font-weight: 650; background: #0f6b4c; color: #fff; }
.ff-btn.secondary { background: #fff; color: #0f172a; border: 1px solid #e2e5eb; }
.ff-error { color: #b91c1c; font-size: 0.9rem; margin: 0 0 0.75rem; }
.ff-list { margin: 0.5rem 0 0; padding: 0; list-style: none; }
.ff-list li { padding: 0.35rem 0; border-bottom: 1px solid #e2e5eb; font-size: 0.95rem; }
.ff-qr svg { width: min(100%, 240px); height: auto; }
.ff-muted { color: #525866; font-size: 0.85rem; }
.ff-app { box-sizing: border-box; min-height: var(--app-height); padding: calc(0.75rem + var(--safe-top)) 0.75rem calc(5.5rem + var(--keyboard-inset, 0px) + var(--safe-bottom, 0px)); font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; background: #f5f6f8; }
.ff-app-bar { display: flex; align-items: flex-end; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.75rem; }
.ff-app-bar h1 { margin: 0; font-size: 1.5rem; }
.ff-app-bar .ff-btn { min-height: 40px; }
.ff-kicker { margin: 0; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #525866; }
.ff-stack { display: flex; flex-direction: column; gap: 0.9rem; }
.ff-kpi { display: grid; gap: 0.6rem; }
.ff-kpi article, .ff-panel { background: #fff; border: 1px solid #e2e5eb; border-radius: 1rem; padding: 0.9rem; }
.ff-figure { margin: 0.2rem 0; font-size: 1.6rem; font-weight: 700; }
.ff-figure.ok { color: #0f6b4c; }
.ff-figure.bad, .bad { color: #b91c1c; }
.ok { color: #0f6b4c; }
.ff-rows, .ff-panel-list { list-style: none; margin: 0.4rem 0 0; padding: 0; }
.ff-rows li, .ff-panel-list li { display: flex; justify-content: space-between; gap: 0.75rem; padding: 0.45rem 0; border-top: 1px solid #e2e5eb; }
.ff-app h2 { margin: 0 0 0.35rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #525866; }
.ff-panel-list { background: #fff; border: 1px solid #e2e5eb; border-radius: 1rem; padding: 0 0.9rem; }
.strong { font-weight: 650; }
.tabular { font-variant-numeric: tabular-nums; white-space: nowrap; }
.ff-tag { margin-left: 0.4rem; border-radius: 999px; background: #fee2e2; color: #b91c1c; font-size: 0.68rem; padding: 0.1rem 0.4rem; }
.ff-tabs { position: fixed; left: 0; right: 0; display: flex; gap: 0.25rem; background: #fff; border-top: 1px solid #e2e5eb; z-index: 20; }
.ff-tabs button { flex: 1; min-height: 48px; border: 0; background: transparent; font: inherit; font-size: 0.72rem; font-weight: 650; color: #525866; }
.ff-tabs button.on { color: #0f172a; }
`;
function applyInsets() {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const layoutHeight = window.innerHeight;
    const visible = viewport?.height ?? layoutHeight;
    const offsetTop = viewport?.offsetTop ?? 0;
    const keyboard = Math.max(0, Math.round(layoutHeight - visible - offsetTop));
    root.style.setProperty("--app-height", `${Math.round(visible)}px`);
    root.style.setProperty("--keyboard-inset", `${keyboard}px`);
    const cssBottom = cssInset("bottom");
    const pluginBottom = Number(root.dataset.safeBottom ?? "0") || 0;
    const androidGap = root.dataset.platform === "android" && cssBottom === 0 && pluginBottom === 0 ? 48 : 0;
    const safeBottom = keyboard > 0 ? 0 : Math.max(cssBottom, pluginBottom, androidGap);
    root.style.setProperty("--safe-bottom", `${safeBottom}px`);
    root.style.setProperty("--safe-top", `${Math.max(cssInset("top"), Number(root.dataset.safeTop ?? "0") || 0)}px`);
    root.style.setProperty("--safe-left", `${Math.max(cssInset("left"), Number(root.dataset.safeLeft ?? "0") || 0)}px`);
    root.style.setProperty("--safe-right", `${Math.max(cssInset("right"), Number(root.dataset.safeRight ?? "0") || 0)}px`);
}
function cssInset(side) {
    const probe = document.createElement("div");
    probe.style.position = "fixed";
    probe.style.visibility = "hidden";
    probe.style.padding = "0";
    probe.style.setProperty("padding-" + side, `env(safe-area-inset-${side}, 0px)`);
    document.body.appendChild(probe);
    const value = Number.parseFloat(getComputedStyle(probe).getPropertyValue("padding-" + side)) || 0;
    probe.remove();
    return value;
}
/** Keeps the focused field and the bottom buttons above the keyboard and the system navigation bar. */
export function AppFrame({ children }) {
    useEffect(() => {
        if (!document.getElementById(STYLE_ID)) {
            const style = document.createElement("style");
            style.id = STYLE_ID;
            style.textContent = FRAME_CSS;
            document.head.appendChild(style);
        }
        const viewport = window.visualViewport;
        applyInsets();
        viewport?.addEventListener("resize", applyInsets);
        viewport?.addEventListener("scroll", applyInsets);
        window.addEventListener("resize", applyInsets);
        const onFocus = (event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement))
                return;
            if (!target.matches("input, textarea, select"))
                return;
            window.setTimeout(() => {
                target.scrollIntoView({ block: "center", inline: "nearest" });
            }, 60);
        };
        document.addEventListener("focusin", onFocus);
        return () => {
            viewport?.removeEventListener("resize", applyInsets);
            viewport?.removeEventListener("scroll", applyInsets);
            window.removeEventListener("resize", applyInsets);
            document.removeEventListener("focusin", onFocus);
        };
    }, []);
    return _jsx("div", { className: "ff-frame", children: children });
}
/** Called by the installed app after the native safe-area plugin reports insets. */
export function setNativeSafeArea(insets, platform) {
    const root = document.documentElement;
    root.dataset.platform = platform;
    root.dataset.safeTop = String(insets.top);
    root.dataset.safeRight = String(insets.right);
    root.dataset.safeBottom = String(insets.bottom);
    root.dataset.safeLeft = String(insets.left);
    applyInsets();
}
