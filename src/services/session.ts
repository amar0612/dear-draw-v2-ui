import { createSessionPort, type Capability, type Session, type SessionConfig } from "../adapters/session";

export type { Capability, Session, SessionConfig };
export { MOCK_SESSION_PARAM } from "../adapters/session";

export interface SessionService {
  readonly session: Session;
  can(capability: Capability): boolean;
}

export function createSessionService(config: SessionConfig): SessionService {
  const session = createSessionPort(config).current();
  return { session, can: (capability) => session.capabilities.includes(capability) };
}
