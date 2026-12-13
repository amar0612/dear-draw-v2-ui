import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./styles/global.css";
import { App } from "./app/App";
import { UpdatePrompt } from "./app/UpdatePrompt";
import { createApiRuntime } from "./api/config";

const runtime = createApiRuntime();

const container = document.getElementById("root");
if (!container) throw new Error("#root element missing");

createRoot(container).render(
  <StrictMode>
    <App runtime={runtime} />
    {import.meta.env.PROD ? <UpdatePrompt /> : null}
  </StrictMode>
);
