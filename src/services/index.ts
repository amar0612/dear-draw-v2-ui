/**
 * Composition root for data services. Features get services from here and
 * never import adapters themselves.
 */
import { createResultsPort, type RuntimeConfig } from "../adapters/runtime";
import { createHealthService, type HealthService } from "./health";
import { createResultsService, type ResultsService } from "./results";

export { readMockScenario } from "../adapters/runtime";
export type { PortError, PortErrorKind, PortResult } from "../adapters/ports";
export type { HealthService, ServiceState, ServiceStatus } from "./health";
export type { HistoryFilters, HistoryPage, ResultsService } from "./results";

export interface Services {
  readonly origin: "mock" | "api" | "none";
  readonly results: ResultsService;
  readonly health: HealthService;
}

export function createServices(config: RuntimeConfig): Services {
  const port = createResultsPort(config);
  return { origin: port.origin, results: createResultsService(port), health: createHealthService(port) };
}
