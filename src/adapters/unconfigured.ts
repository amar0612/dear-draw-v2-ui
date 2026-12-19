/**
 * UnconfiguredAdapter: API mode without a valid host. Every call fails with
 * "unconfigured" so the UI shows the service-unavailable state. It never
 * falls back to mock data (docs/API_INTEGRATION.md §4).
 */
import type { DrawDefinitionView, DrawView, HealthView, ResultPageView, ResultView } from "../domain/results";
import { failure, type PortResult, type ResultsPort } from "./ports";

const unconfigured = <T>(): Promise<PortResult<T>> => Promise.resolve(failure("unconfigured"));

export class UnconfiguredAdapter implements ResultsPort {
  readonly origin = "none" as const;
  getHealth(): Promise<PortResult<HealthView>> { return unconfigured(); }
  listDrawDefinitions(): Promise<PortResult<readonly DrawDefinitionView[]>> { return unconfigured(); }
  getLatestResults(): Promise<PortResult<readonly ResultView[]>> { return unconfigured(); }
  listResults(): Promise<PortResult<ResultPageView>> { return unconfigured(); }
  getDraw(): Promise<PortResult<DrawView>> { return unconfigured(); }
}
