import type { Capability } from "../../services";
import { useServices } from "../../services/react";

/** Whether the current session has a capability. Always decided by the session, never by the client. */
export function useCan(capability: Capability): boolean {
  return useServices().session.can(capability);
}
