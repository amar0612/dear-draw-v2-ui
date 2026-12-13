import type { PushTarget } from "./webpush";

export interface StoredSubscription extends PushTarget {
  id: number;
}

export interface Job {
  draw_id: string;
  definition_id: string;
  /** JSON AlertMessage. */
  payload: string;
  /** Highest subscription id already sent to. */
  cursor: number;
}

/** Storage used by the worker. D1 in production; in-memory in tests. */
export interface Store {
  countSubscriptions(): Promise<number>;
  upsertSubscription(target: PushTarget, topics: string[], now: string): Promise<void>;
  deleteSubscription(endpoint: string): Promise<void>;
  deleteSubscriptions(endpoints: string[]): Promise<void>;
  /** Subscriptions with id > after that include `topic`, in id order. */
  subscriptionsFor(topic: string, after: number, limit: number): Promise<StoredSubscription[]>;
  /** Draw ids that already have a job (sent or in progress). */
  knownJobs(drawIds: string[]): Promise<Set<string>>;
  createJob(job: Omit<Job, "cursor">, now: string): Promise<void>;
  openJobs(): Promise<Job[]>;
  advanceJob(drawId: string, cursor: number, done: boolean): Promise<void>;
}

/** Minimal D1 surface used here (see schema.sql). */
export interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
    };
  };
}

/** Topics are stored as ",a,b," so one LIKE finds a topic without false prefixes. */
export const topicsColumn = (topics: string[]) => `,${[...new Set(topics)].sort().join(",")},`;

export function d1Store(db: D1Like): Store {
  return {
    async countSubscriptions() {
      const row = await db.prepare("SELECT COUNT(*) AS n FROM subscriptions").bind().first<{ n: number }>();
      return row?.n ?? 0;
    },
    async upsertSubscription(t, topics, now) {
      await db
        .prepare(
          `INSERT INTO subscriptions (endpoint, p256dh, auth, topics, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
           ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, topics = excluded.topics, updated_at = excluded.updated_at`
        )
        .bind(t.endpoint, t.p256dh, t.auth, topicsColumn(topics), now)
        .run();
    },
    async deleteSubscription(endpoint) {
      await db.prepare("DELETE FROM subscriptions WHERE endpoint = ?1").bind(endpoint).run();
    },
    async deleteSubscriptions(endpoints) {
      if (endpoints.length === 0) return;
      await db.prepare(`DELETE FROM subscriptions WHERE endpoint IN (${endpoints.map((_, i) => `?${i + 1}`).join(",")})`).bind(...endpoints).run();
    },
    async subscriptionsFor(topic, after, limit) {
      const { results } = await db
        .prepare("SELECT id, endpoint, p256dh, auth FROM subscriptions WHERE id > ?1 AND topics LIKE ?2 ORDER BY id LIMIT ?3")
        .bind(after, `%,${topic},%`, limit)
        .all<StoredSubscription>();
      return results;
    },
    async knownJobs(drawIds) {
      if (drawIds.length === 0) return new Set();
      const { results } = await db
        .prepare(`SELECT draw_id FROM jobs WHERE draw_id IN (${drawIds.map((_, i) => `?${i + 1}`).join(",")})`)
        .bind(...drawIds)
        .all<{ draw_id: string }>();
      return new Set(results.map((r) => r.draw_id));
    },
    async createJob(job, now) {
      await db
        .prepare("INSERT OR IGNORE INTO jobs (draw_id, definition_id, payload, cursor, done, created_at) VALUES (?1, ?2, ?3, 0, 0, ?4)")
        .bind(job.draw_id, job.definition_id, job.payload, now)
        .run();
    },
    async openJobs() {
      const { results } = await db.prepare("SELECT draw_id, definition_id, payload, cursor FROM jobs WHERE done = 0 ORDER BY created_at").bind().all<Job>();
      return results;
    },
    async advanceJob(drawId, cursor, done) {
      await db.prepare("UPDATE jobs SET cursor = ?2, done = ?3 WHERE draw_id = ?1").bind(drawId, cursor, done ? 1 : 0).run();
    }
  };
}

/** In-memory store with the same behaviour, for tests and local runs. */
export function memoryStore(): Store & { subs: StoredSubscription[]; topics: Map<string, string>; jobs: Map<string, Job & { done: boolean }> } {
  let nextId = 1;
  const subs: StoredSubscription[] = [];
  const topics = new Map<string, string>();
  const jobs = new Map<string, Job & { done: boolean }>();
  return {
    subs,
    topics,
    jobs,
    async countSubscriptions() {
      return subs.length;
    },
    async upsertSubscription(t, ts) {
      const found = subs.find((s) => s.endpoint === t.endpoint);
      if (found) Object.assign(found, t);
      else subs.push({ id: nextId++, ...t });
      topics.set(t.endpoint, topicsColumn(ts));
    },
    async deleteSubscription(endpoint) {
      const i = subs.findIndex((s) => s.endpoint === endpoint);
      if (i >= 0) subs.splice(i, 1);
      topics.delete(endpoint);
    },
    async deleteSubscriptions(endpoints) {
      for (const e of endpoints) await this.deleteSubscription(e);
    },
    async subscriptionsFor(topic, after, limit) {
      return subs.filter((s) => s.id > after && (topics.get(s.endpoint) ?? "").includes(`,${topic},`)).slice(0, limit);
    },
    async knownJobs(ids) {
      return new Set(ids.filter((id) => jobs.has(id)));
    },
    async createJob(job) {
      if (!jobs.has(job.draw_id)) jobs.set(job.draw_id, { ...job, cursor: 0, done: false });
    },
    async openJobs() {
      return [...jobs.values()].filter((j) => !j.done).map((j) => ({ draw_id: j.draw_id, definition_id: j.definition_id, payload: j.payload, cursor: j.cursor }));
    },
    async advanceJob(id, cursor, done) {
      const j = jobs.get(id);
      if (j) Object.assign(j, { cursor, done });
    }
  };
}
