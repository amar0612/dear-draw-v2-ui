import { alertFor } from "../../../src/push/message";
import type { Result, ResultList } from "../../../src/api/types";
import type { Store } from "./store";
import { sendPush, type Vapid } from "./webpush";

export interface CronConfig {
  apiBaseUrl: string;
  topics: string[];
  vapid: Vapid;
  /** Pushes per run. The free plan allows 50 subrequests per invocation, one of which reads the API. */
  batchSize: number;
}

export interface CronDeps {
  store: Store;
  fetch: typeof fetch;
  now: Date;
}

export interface CronReport {
  checked: number;
  newJobs: string[];
  sent: number;
  failed: number;
  removed: number;
}

/** Results older than this are never announced (e.g. on first deploy). */
export const ANNOUNCE_WINDOW_MS = 6 * 3600_000;

function looksLikeResult(r: unknown): r is Result {
  const x = r as Partial<Result> | null;
  return !!x && typeof x.draw_id === "string" && typeof x.definition_id === "string" && typeof x.draw_name === "string" && Array.isArray(x.tiers);
}

/**
 * One scheduled run:
 * 1. Read GET /v1/results/latest (published results only, per the contract).
 * 2. Open a job for each recent result not announced before.
 * 3. Send up to batchSize notifications across open jobs, resuming from each
 *    job's cursor, and delete subscriptions the push service reports gone.
 */
export async function runCron(cfg: CronConfig, deps: CronDeps): Promise<CronReport> {
  const report: CronReport = { checked: 0, newJobs: [], sent: 0, failed: 0, removed: 0 };
  const now = deps.now.getTime();

  if (cfg.apiBaseUrl) {
    try {
      const res = await deps.fetch(`${cfg.apiBaseUrl.replace(/\/+$/, "")}/v1/results/latest`, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const body = (await res.json()) as Partial<ResultList>;
        const recent = (Array.isArray(body.data) ? body.data : []).filter(looksLikeResult).filter((r) => {
          if (!cfg.topics.includes(r.definition_id) || !r.scheduled_at) return false;
          const at = Date.parse(r.scheduled_at);
          return at <= now + 5 * 60_000 && now - at <= ANNOUNCE_WINDOW_MS;
        });
        report.checked = recent.length;
        const known = await deps.store.knownJobs(recent.map((r) => r.draw_id));
        for (const r of recent) {
          if (known.has(r.draw_id)) continue;
          await deps.store.createJob({ draw_id: r.draw_id, definition_id: r.definition_id, payload: JSON.stringify(alertFor(r)) }, deps.now.toISOString());
          report.newJobs.push(r.draw_id);
        }
      }
    } catch {
      // API unreachable: keep sending jobs already opened.
    }
  }

  let budget = cfg.batchSize;
  const tokens = new Map<string, string>();
  const gone: string[] = [];
  for (const job of await deps.store.openJobs()) {
    if (budget <= 0) break;
    const subs = await deps.store.subscriptionsFor(job.definition_id, job.cursor, budget);
    const results = await Promise.allSettled(subs.map((s) => sendPush(s, job.payload, cfg.vapid, { fetch: deps.fetch, now: deps.now, tokens })));
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.status >= 200 && r.value.status < 300) report.sent++;
      else {
        report.failed++;
        if (r.status === "fulfilled" && r.value.gone) gone.push(r.value.endpoint);
      }
    }
    const done = subs.length < budget;
    budget -= subs.length;
    await deps.store.advanceJob(job.draw_id, subs.at(-1)?.id ?? job.cursor, done);
  }
  await deps.store.deleteSubscriptions(gone);
  report.removed = gone.length;
  return report;
}
