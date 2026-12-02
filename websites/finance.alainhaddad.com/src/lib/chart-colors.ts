"use client";

import { useSyncExternalStore } from "react";

export type ChartColors = {
  isDark: boolean;
  surface: string;
  card: string;
  line: string;
  ink: string;
  muted: string;
  cursor: string;
  /** Semantic series colors tuned for high contrast in light & dark mode */
  income: string;
  spending: string;
  negative: string;
  warning: string;
  accent: string;
  teal: string;
  /** Legacy aliases kept for compatibility */
  ok: string;
  short: string;
  /** 8-color accessible categorical palette */
  palette: readonly string[];
};

const lightColors: ChartColors = {
  isDark: false,
  surface: "#f5f6f8",
  card: "#ffffff",
  line: "#e2e5eb",
  ink: "#0f172a",
  muted: "#64748b",
  cursor: "rgba(15, 23, 42, 0.06)",
  income: "#059669",
  spending: "#2563eb",
  negative: "#dc2626",
  warning: "#d97706",
  accent: "#7c3aed",
  teal: "#0d9488",
  ok: "#059669",
  short: "#dc2626",
  palette: [
    "#2563eb", // blue
    "#059669", // emerald
    "#d97706", // amber
    "#7c3aed", // violet
    "#0891b2", // cyan
    "#e11d48", // rose
    "#4f46e5", // indigo
    "#65a30d", // lime
  ],
};

const darkColors: ChartColors = {
  isDark: true,
  surface: "#0b0b0e",
  card: "#16161b",
  line: "#2d2d37",
  ink: "#f5f5f7",
  muted: "#9ca3af",
  cursor: "rgba(255, 255, 255, 0.06)",
  income: "#34d399",
  spending: "#60a5fa",
  negative: "#f87171",
  warning: "#fbbf24",
  accent: "#a78bfa",
  teal: "#2dd4bf",
  ok: "#34d399",
  short: "#f87171",
  palette: [
    "#60a5fa", // blue
    "#34d399", // emerald
    "#fbbf24", // amber
    "#a78bfa", // violet
    "#22d3ee", // cyan
    "#fb7185", // rose
    "#818cf8", // indigo
    "#a3e635", // lime
  ],
};

function readChartColors(): ChartColors {
  if (typeof window === "undefined") return lightColors;
  const isDark = document.documentElement.classList.contains("dark");
  return isDark ? darkColors : lightColors;
}

function getServerSnapshot(): ChartColors {
  return lightColors;
}

function subscribe(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onStoreChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onStoreChange);
  };
}

export function useChartColors(): ChartColors {
  return useSyncExternalStore(subscribe, readChartColors, getServerSnapshot);
}
