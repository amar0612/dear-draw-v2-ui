/**
 * SessionPort (docs/ARCHITECTURE.md §7): who the user is and what they may
 * use. Capabilities always come from the session, never from client-side
 * decisions. FE0 has no sign-in, so there are only two implementations:
 *
 *   anonymous  the default in every build: customer only.
 *   mock       development and test builds only, and only when asked for
 *              (?session=mock-retailer). Grants the retailer capability so the
 *              Retailer shell can be reviewed. Always labelled; nothing is
 *              signed in and no credential exists.
 *
 * Real sessions (D7, backend PR #14) replace these through the same port.
 */
export const CAPABILITIES = ["customer", "retailer"] as const;
export type Capability = (typeof CAPABILITIES)[number];

export interface Session {
  readonly kind: "anonymous" | "mock";
  readonly capabilities: readonly Capability[];
}

export interface SessionPort {
  current(): Session;
}

export const ANONYMOUS_SESSION: Session = Object.freeze({ kind: "anonymous", capabilities: Object.freeze(["customer"] as const) });
export const MOCK_RETAILER_SESSION: Session = Object.freeze({ kind: "mock", capabilities: Object.freeze(["customer", "retailer"] as const) });

export const MOCK_SESSION_PARAM = "session";
export const MOCK_SESSION_VALUE = "mock-retailer";

export interface SessionConfig {
  /** True only in development builds or builds made with VITE_MOCK_SESSION=enabled. Never in a deployed build. */
  readonly allowMock: boolean;
  /** The ?session= value, if any. */
  readonly requested: string | null;
}

export function createSessionPort(config: SessionConfig): SessionPort {
  const session = config.allowMock && config.requested === MOCK_SESSION_VALUE ? MOCK_RETAILER_SESSION : ANONYMOUS_SESSION;
  return { current: () => session };
}
