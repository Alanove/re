import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../../packages/family-finance/src/**/*.{js,ts,jsx,tsx}",
    "../../../packages/family-finance/dist/**/*.{js,mjs}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "var(--surface)",
        card: "var(--card)",
        ink: "var(--ink)",
        "on-ink": "var(--on-ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        ok: {
          DEFAULT: "var(--ok)",
          text: "var(--ok-text)",
        },
        short: {
          DEFAULT: "var(--short)",
          text: "var(--short-text)",
        },
      },
      boxShadow: {
        card: "var(--shadow-card)",
      },
    },
  },
  plugins: [],
} satisfies Config;
