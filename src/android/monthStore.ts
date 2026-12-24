import type { MonthStore } from "../api/files";

const NAME = "dd.months.v1";
/** Never requested: only a name for the stored copy. */
const at = (key: string) => `https://kept.invalid${key}`;
const month = (address: string) => address.split("?")[0];

/** Past months kept on the phone, so the archive is downloaded once and then only months that change. */
export function createMonthStore(): MonthStore | null {
  if (typeof caches === "undefined") return null;
  return {
    get: async (key) => (await (await caches.open(NAME)).match(at(key)))?.text() ?? null,
    put: async (key, body) => {
      const kept = await caches.open(NAME);
      await kept.put(at(key), new Response(body, { headers: { "content-type": "application/json" } }));
      for (const old of await kept.keys()) if (old.url !== at(key) && month(old.url) === month(at(key))) await kept.delete(old);
    }
  };
}
