/**
 * HttpAdapter: the public API v1 over HTTPS. Unauthenticated (credentials are
 * never sent), redirects are refused, and every body is validated with the
 * contract's Zod schemas before it is mapped. It never produces MOCK_FIXTURE.
 */
import type { DrawDefinitionView, DrawView, HealthView, ResultPageView, ResultView } from "../domain/results";
import { failure, type HistoryQuery, type LatestQuery, type PortResult, type ResultsPort } from "./ports";
import { decoders, paths, type BuiltPath } from "./protocol";

export interface HttpAdapterOptions {
  /** Validated base URL, e.g. "https://api.example.invalid". No trailing slash needed. */
  readonly baseUrl: string;
  readonly fetch?: typeof fetch;
  /** Generous by default for slow mobile networks. */
  readonly timeoutMs?: number;
}

export class HttpAdapter implements ResultsPort {
  readonly origin = "api" as const;
  readonly #base: string;
  readonly #fetch: typeof fetch;
  readonly #timeoutMs: number;

  constructor(options: HttpAdapterOptions) {
    this.#base = options.baseUrl.replace(/\/+$/, "");
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.#timeoutMs = options.timeoutMs ?? 15_000;
  }

  getHealth(signal?: AbortSignal): Promise<PortResult<HealthView>> {
    return this.#run(paths.health(), decoders.health, signal);
  }
  listDrawDefinitions(signal?: AbortSignal): Promise<PortResult<readonly DrawDefinitionView[]>> {
    return this.#run(paths.definitions(), decoders.definitions, signal);
  }
  getLatestResults(query?: LatestQuery, signal?: AbortSignal): Promise<PortResult<readonly ResultView[]>> {
    return this.#run(paths.latest(query), decoders.latest, signal);
  }
  listResults(query?: HistoryQuery, signal?: AbortSignal): Promise<PortResult<ResultPageView>> {
    return this.#run(paths.history(query), decoders.history, signal);
  }
  getDraw(drawId: string, signal?: AbortSignal): Promise<PortResult<DrawView>> {
    return this.#run(paths.draw(drawId), decoders.draw, signal);
  }

  async #run<T>(
    built: BuiltPath,
    decode: (status: number, body: unknown, origin: "api") => PortResult<T>,
    signal?: AbortSignal
  ): Promise<PortResult<T>> {
    if (!built.ok) return built;
    if (signal?.aborted) return failure("aborted");

    const controller = new AbortController();
    const timing = { timedOut: false };
    const timer = setTimeout(() => {
      timing.timedOut = true;
      controller.abort();
    }, this.#timeoutMs);
    const onAbort = () => { controller.abort(); };
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      let response: Response;
      try {
        response = await this.#fetch(`${this.#base}${built.path}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          signal: controller.signal
        });
      } catch {
        return failure(timing.timedOut ? "timeout" : signal?.aborted ? "aborted" : "network");
      }

      const type = response.headers.get("content-type") ?? "";
      let body: unknown = null;
      if (/^application\/json\b/i.test(type)) {
        try {
          body = await response.json();
        } catch {
          if (timing.timedOut) return failure("timeout");
          if (signal?.aborted) return failure("aborted");
          return failure("contract_violation", response.status);
        }
      } else if (response.ok) {
        // A success without a JSON body is not the contract.
        return failure("contract_violation", response.status);
      }
      return decode(response.status, body, "api");
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}
