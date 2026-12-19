/**
 * Development-only switches for exercising UI states against the mock.
 * "live" shifts the mock clock so the next draw is due ~12 s after load and
 * publishes 15 s later, to demonstrate the live flow end to end.
 * Set with `?mock=<scenario>` in the address bar (kept for the tab session)
 * or VITE_MOCK_SCENARIO. Ignored in API mode.
 */
export const MOCK_SCENARIOS = ["default", "live", "empty", "unavailable", "error", "slow"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

const KEY = "dear-draw:mock-scenario";

function isScenario(v: unknown): v is MockScenario {
  return typeof v === "string" && (MOCK_SCENARIOS as readonly string[]).includes(v);
}

export function readMockScenario(): MockScenario {
  if (typeof window !== "undefined") {
    // ?mock=<scenario>, or #<scenario> where a host passes only the hash (the hosted preview).
    const fromUrl = new URLSearchParams(window.location.search).get("mock") ?? window.location.hash.replace(/^#/, "");
    if (isScenario(fromUrl)) {
      try { sessionStorage.setItem(KEY, fromUrl); } catch { /* storage unavailable */ }
      return fromUrl;
    }
    try {
      const stored = sessionStorage.getItem(KEY);
      if (isScenario(stored)) return stored;
    } catch { /* storage unavailable */ }
  }
  const env = import.meta.env.VITE_MOCK_SCENARIO;
  return isScenario(env) ? env : "default";
}
