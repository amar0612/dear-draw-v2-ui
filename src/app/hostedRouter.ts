import { createMemoryRouter } from "react-router";
import { premiumStore } from "../premium/store";
import { routes } from "./routes";

const DESK = { seller: "/premium/seller", customer: "/premium/explore" } as const;

/**
 * The hosted preview has no addresses of its own, so the phone's Back button
 * would close it, and reopening it would look like being signed out. Someone
 * signed in starts on their dashboard, and one spare history entry catches
 * Back and turns it into a step back inside the app.
 */
export function hostedRouter() {
  const { role } = premiumStore().get();
  const router = createMemoryRouter(routes, role ? { initialEntries: ["/premium", DESK[role]], initialIndex: 1 } : {});
  let depth = role ? 1 : 0;
  router.subscribe((s) => {
    if (s.navigation.state !== "idle" || s.location === last) return;
    last = s.location;
    if (s.historyAction === "PUSH") depth++;
    else if (s.historyAction === "POP") depth = Math.max(0, depth - 1);
    if (depth) arm();
  });
  let last = router.state.location;
  let armed = false;
  const arm = () => {
    if (armed) return;
    try { window.history.pushState({ dd: 1 }, ""); armed = true; } catch { /* not allowed here: Back leaves the preview */ }
  };
  window.addEventListener("popstate", () => {
    if (!armed) return;
    armed = false;
    if (!depth) return;
    arm();
    void router.navigate(-1);
  });
  // Browsers skip entries made before the first touch.
  window.addEventListener("pointerdown", () => { if (depth) arm(); }, { passive: true });
  return router;
}
