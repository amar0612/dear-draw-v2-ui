/**
 * Service status for the status banner. Never throws: every outcome is one
 * of four states, and "unconfigured" is distinct so a missing host is never
 * mistaken for an outage or for mock data.
 */
import type { ResultsPort } from "../adapters/ports";
import type { DataOrigin } from "../domain/results";

export type ServiceState = "ok" | "unavailable" | "unreachable" | "unconfigured";

export interface ServiceStatus {
  readonly state: ServiceState;
  readonly origin: DataOrigin | "none";
}

export interface HealthService {
  status(signal?: AbortSignal): Promise<ServiceStatus>;
}

export function createHealthService(port: ResultsPort): HealthService {
  return {
    async status(signal) {
      const res = await port.getHealth(signal);
      if (res.ok) {
        const ok = res.value.status === "ok" && res.value.database === "ok";
        return { state: ok ? "ok" : "unavailable", origin: res.value.origin };
      }
      const { kind } = res.error;
      const state: ServiceState =
        kind === "unconfigured" ? "unconfigured"
        : kind === "service_unavailable" || kind === "internal_error" ? "unavailable"
        : "unreachable";
      return { state, origin: port.origin };
    }
  };
}
