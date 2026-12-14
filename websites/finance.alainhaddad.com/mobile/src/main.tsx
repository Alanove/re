import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyTheme, readThemePreference } from "@local/family-finance/react";
import { App } from "./App";
import "./styles.css";

applyTheme(readThemePreference());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
