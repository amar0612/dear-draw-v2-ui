import type { DearDrawApi } from "./client";
import { ApiError } from "./errors";
import type { DrawDefinition, DrawDetail, Result } from "./types";

/**
 * The same contract as the HTTP API, answered from the published result files (the backend's
 * docs/RESULTS_FILES.md): `v1/feed.json` for the last few days and one file per month before that.
 * Opening the app costs one or two small downloads, however many people open it at once.
 */
interface Feed {
  schema: 1;
  checked_at: string;
  from: string;
  definitions: DrawDefinition[];
  latest: Result[];
  draws: DrawDetail[];
  months: { month: string; v: string }[];
}

/** Several screens ask at once; they share one download. */
const FEED_FRESH_MS = 20_000;
/** The publisher signs the feed at least every 5 minutes. Older than this, it has stopped. */
const FEED_STALE_MS = 20 * 60_000;
/** Past wins read every month; parsed months are shared with that history, so keeping them costs little. */
const MONTHS_KEPT = 120;

/** Where downloaded months are kept between visits. Losing it only means downloading again. */
export interface MonthStore {
  get(key: string): Promise<string | null>;
  /** Also drops older versions of the same month. */
  put(key: string, body: string): Promise<void>;
}

export function createFilesClient(baseUrl: string, fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis), clock: () => number = Date.now, store: MonthStore | null = null): DearDrawApi {
  const root = baseUrl.replace(/\/+$/, "");
  let feed: { at: number; value: Promise<Feed> } | null = null;
  const months = new Map<string, Promise<DrawDetail[]>>();

  async function download(path: string): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await fetchImpl(`${root}${path}`, { method: "GET", headers: { Accept: "application/json" } });
    } catch {
      throw new ApiError("unavailable", null, null, `network error for ${path}`);
    }
    // A missing file is a publishing fault, never "no such draw".
    if (!res.ok) throw new ApiError("unavailable", res.status, null, `HTTP ${res.status} for ${path}`);
    let body: unknown;
    try { body = await res.json(); } catch { throw new ApiError("internal", res.status, null, `non-JSON response for ${path}`); }
    if (!isFile(body)) throw new ApiError("internal", res.status, null, `unexpected contents in ${path}`);
    return body;
  }

  /** The kept copy of this exact version, or a download that is then kept. */
  async function keptOrDownloaded(key: string): Promise<Record<string, unknown>> {
    if (!store) return download(key);
    try {
      const body: unknown = JSON.parse((await store.get(key)) ?? "null");
      if (isFile(body)) return body;
    } catch { /* unreadable: download it again */ }
    const file = await download(key);
    void store.put(key, JSON.stringify(file)).catch(() => undefined);
    return file;
  }

  function getFeed(): Promise<Feed> {
    const now = clock();
    if (feed && now >= feed.at && now - feed.at < FEED_FRESH_MS) return feed.value;
    const value = download("/v1/feed.json") as Promise<unknown> as Promise<Feed>;
    const mine = { at: now, value };
    feed = mine;
    value.catch(() => { if (feed === mine) feed = null; });
    return value;
  }

  /** `v` changes with the file, so a month already held is only downloaded again when it changed. */
  function getMonth({ month, v }: { month: string; v: string }): Promise<DrawDetail[]> {
    const key = `/v1/months/${month}.json?v=${v}`;
    const held = months.get(key);
    if (held) return held;
    const value = keptOrDownloaded(key).then((f) => f.draws as DrawDetail[]);
    months.set(key, value);
    value.catch(() => months.delete(key));
    for (const old of months.keys()) { if (months.size <= MONTHS_KEPT) break; months.delete(old); }
    return value;
  }

  /** Published results in range, newest first: the feed's days, then month by month. */
  async function* resultsBetween(from: string, to: string): AsyncGenerator<Result> {
    const f = await getFeed();
    const pick = (draws: DrawDetail[], lo: string, before: string | null) => draws
      .flatMap((d) => (d.result && d.draw.draw_date >= lo && d.draw.draw_date <= to && (before === null || d.draw.draw_date < before) ? [d.result] : []))
      .sort((a, b) => (position(a) < position(b) ? 1 : -1));
    yield* pick(f.draws, from > f.from ? from : f.from, null);
    if (from >= f.from) return;
    for (const m of [...f.months].sort((a, b) => (a.month < b.month ? 1 : -1))) {
      if (m.month > f.from.slice(0, 7) || m.month > to.slice(0, 7)) continue;
      if (m.month < from.slice(0, 7)) return;
      yield* pick(await getMonth(m), from, f.from);
    }
  }

  return {
    getHealth: async (signal) => {
      const up = await cancellable(getFeed(), signal).then((f) => clock() - Date.parse(f.checked_at) < FEED_STALE_MS, (e: unknown) => { if (isAbort(e)) throw e; return false; });
      return { status: up ? "ok" : "unavailable", api_version: "1.0.0", database: up ? "ok" : "unavailable" };
    },
    listDrawDefinitions: async (signal) => ({ data: (await cancellable(getFeed(), signal)).definitions }),
    getLatestResults: async ({ definition } = {}, signal) => {
      const f = await cancellable(getFeed(), signal);
      if (definition) known(f, definition);
      return { data: definition ? f.latest.filter((r) => r.definition_id === definition) : f.latest };
    },
    listResults: (query = {}, signal) => cancellable((async () => {
      const { definition, from = "0000-01-01", to = "9999-12-31", limit = 20, cursor } = query;
      if (definition) known(await getFeed(), definition);
      if (cursor !== undefined && !/^\d{4}-\d{2}-\d{2}\|/.test(cursor)) throw new ApiError("invalid_parameter", 400, "invalid_parameter", "not a cursor of this client");
      const last = cursor && cursor.slice(0, 10) < to ? cursor.slice(0, 10) : to;
      const data: Result[] = [];
      let end = "";
      for await (const r of resultsBetween(from, last)) {
        if ((definition && r.definition_id !== definition) || (cursor && position(r) >= cursor)) continue;
        if (data.length === limit) return { data, page: { limit, next_cursor: end } };
        data.push(r);
        end = position(r);
      }
      return { data, page: { limit, next_cursor: null } };
    })(), signal),
    getDraw: (drawId, signal) => cancellable((async () => {
      const f = await getFeed();
      const date = drawId.slice(-10);
      const ref = f.months.find((m) => m.month === date.slice(0, 7));
      const draws = date >= f.from ? f.draws : ref ? await getMonth(ref) : [];
      const found = draws.find((d) => d.draw.draw_id === drawId);
      if (!found) throw new ApiError("not_found", 404, "not_found", "no such draw in the published files");
      return found;
    })(), signal)
  };
}

const isFile = (body: unknown): body is Record<string, unknown> =>
  typeof body === "object" && body !== null && (body as Feed).schema === 1 && Array.isArray((body as Feed).draws);

const position = (r: Result) => `${r.draw_date}|${r.draw_id}`;

function known(f: Feed, definition: string) {
  if (!f.definitions.some((d) => d.id === definition)) throw new ApiError("not_found", 404, "not_found", "unknown draw definition");
}

const isAbort = (e: unknown) => (e as Error | null)?.name === "AbortError";

/** One screen leaving must not cancel a download other screens share. */
function cancellable<T>(work: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return work;
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise((resolve, reject) => {
    const stop = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}
