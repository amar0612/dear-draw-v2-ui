import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { applyPreferences, readPreferences } from "./app/preferences";
import { App } from "./app/App";

// Apply stored display preferences before the first paint to avoid a theme flash.
try {
  applyPreferences(readPreferences(window.localStorage));
} catch {
  /* storage unavailable: defaults apply */
}

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root is missing from index.html");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
