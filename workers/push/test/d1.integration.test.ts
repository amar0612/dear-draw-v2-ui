// @vitest-environment node
// Runs the D1 queries against a real local D1 (Miniflare via wrangler's
// getPlatformProxy). Skipped unless wrangler is installed in workers/push.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { d1Store, type D1Like } from "../src/store";

const dir = fileURLToPath(new URL("..", import.meta.url));
type Proxy = { env: { DB: D1Like & { exec(sql: string): Promise<unknown> } }; dispose(): Promise<void> };
let proxy: Proxy | null = null;
try {
  const wrangler = (await import(/* @vite-ignore */ `${dir}node_modules/wrangler/wrangler-dist/cli.js`)) as { getPlatformProxy(o: object): Promise<Proxy> };
  proxy = await wrangler.getPlatformProxy({ configPath: `${dir}wrangler.toml`, persist: false });
} catch {
  proxy = null;
}

describe.skipIf(!proxy)("D1 store (local D1)", () => {
  afterAll(() => proxy?.dispose());

  it("upserts, filters by topic, pages by id, tracks jobs and deletes", async () => {
    const db = proxy!.env.DB;
    for (const stmt of readFileSync(`${dir}schema.sql`, "utf8").replace(/--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean)) {
      await db.prepare(stmt).bind().run();
    }
    const s = d1Store(db);
    const key = { p256dh: "p", auth: "a" };
    await s.upsertSubscription({ endpoint: "https://fcm.googleapis.com/1", ...key }, ["nl-dear-1pm"], "t");
    await s.upsertSubscription({ endpoint: "https://fcm.googleapis.com/2", ...key }, ["nl-dear-8pm"], "t");
    await s.upsertSubscription({ endpoint: "https://fcm.googleapis.com/3", ...key }, ["nl-dear-8pm", "nl-dear-1pm"], "t");
    await s.upsertSubscription({ endpoint: "https://fcm.googleapis.com/1", p256dh: "p2", auth: "a2" }, ["nl-dear-1pm"], "t2");
    expect(await s.countSubscriptions()).toBe(3);

    const first = await s.subscriptionsFor("nl-dear-1pm", 0, 1);
    expect(first.map((x) => [x.endpoint, x.p256dh])).toEqual([["https://fcm.googleapis.com/1", "p2"]]);
    const rest = await s.subscriptionsFor("nl-dear-1pm", first[0]!.id, 10);
    expect(rest.map((x) => x.endpoint)).toEqual(["https://fcm.googleapis.com/3"]);
    // "nl-dear-1" must not match "nl-dear-1pm".
    expect(await s.subscriptionsFor("nl-dear-1", 0, 10)).toEqual([]);

    await s.createJob({ draw_id: "d1", definition_id: "nl-dear-1pm", payload: "{}" }, "t");
    await s.createJob({ draw_id: "d1", definition_id: "nl-dear-1pm", payload: "{}" }, "t");
    expect([...(await s.knownJobs(["d1", "d2"]))]).toEqual(["d1"]);
    await s.advanceJob("d1", 5, false);
    expect(await s.openJobs()).toEqual([{ draw_id: "d1", definition_id: "nl-dear-1pm", payload: "{}", cursor: 5 }]);
    await s.advanceJob("d1", 5, true);
    expect(await s.openJobs()).toEqual([]);

    await s.deleteSubscriptions(["https://fcm.googleapis.com/1", "https://fcm.googleapis.com/2"]);
    await s.deleteSubscription("https://fcm.googleapis.com/3");
    expect(await s.countSubscriptions()).toBe(0);
  });
});
