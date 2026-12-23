import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-bengali";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";
import "./styles/global.css";
import { App } from "./app/App";
import { UpdatePrompt } from "./app/UpdatePrompt";
import { createApiRuntime } from "./api/config";
import { isDashboard, premiumStore } from "./premium/store";

const runtime = createApiRuntime();

// Closing the app signed the person out, so an old dashboard address leads to the sign-in page.
if (!premiumStore().get().role && isDashboard(window.location.pathname)) window.history.replaceState(null, "", "/premium");

const container = document.getElementById("root");
if (!container) throw new Error("#root element missing");

createRoot(container).render(
  <StrictMode>
    <App runtime={runtime} />
    {import.meta.env.PROD ? <UpdatePrompt /> : null}
  </StrictMode>
);
