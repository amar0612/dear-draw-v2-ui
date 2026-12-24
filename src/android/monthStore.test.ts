import { afterEach, describe, expect, it, vi } from "vitest";
import { createMonthStore } from "./monthStore";

afterEach(() => vi.unstubAllGlobals());

describe("months kept on the phone", () => {
  it("returns only the exact version and drops the one it replaces", async () => {
    const held = new Map<string, Response>();
    vi.stubGlobal("caches", { open: async () => ({
      match: async (u: string) => held.get(u)?.clone(),
      put: async (u: string, r: Response) => void held.set(u, r),
      keys: async () => [...held.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => held.delete(r.url)
    }) });
    const store = createMonthStore()!;
    await store.put("/v1/months/2026-10.json?v=a", "ten");
    await store.put("/v1/months/2026-11.json?v=a", "old");
    await store.put("/v1/months/2026-11.json?v=b", "new");
    expect(await store.get("/v1/months/2026-11.json?v=a")).toBeNull();
    expect(await store.get("/v1/months/2026-11.json?v=b")).toBe("new");
    expect(await store.get("/v1/months/2026-10.json?v=a")).toBe("ten");
    expect(held.size).toBe(2);
  });

  it("is simply absent where the phone offers no storage", () => {
    vi.stubGlobal("caches", undefined);
    expect(createMonthStore()).toBeNull();
  });
});
