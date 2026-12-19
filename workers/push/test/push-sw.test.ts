// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type Handler = (e: unknown) => void;

function loadWorker() {
  const handlers: Record<string, Handler> = {};
  const shown: { title: string; options: { body: string; data: { url: string }; tag?: string } }[] = [];
  const opened: string[] = [];
  const self = {
    location: { origin: "https://app.example.test" },
    addEventListener: (type: string, fn: Handler) => (handlers[type] = fn),
    registration: { showNotification: async (title: string, options: never) => void shown.push({ title, options }) },
    clients: { matchAll: async () => [], openWindow: async (url: string) => void opened.push(url) }
  } as Record<string, unknown>;
  runInNewContext(readFileSync(new URL("../../../public/push-sw.js", import.meta.url), "utf8"), { self, URL });
  return { handlers, shown, opened };
}

const pushEvent = (payload: unknown) => {
  let pending: Promise<unknown> = Promise.resolve();
  return {
    event: { data: { json: () => (typeof payload === "string" ? JSON.parse(payload) : payload) }, waitUntil: (p: Promise<unknown>) => (pending = p) },
    done: () => pending
  };
};

describe("service worker push handler", () => {
  it("shows the alert and opens its result page when tapped", async () => {
    const w = loadWorker();
    const e = pushEvent({ title: "Nagaland Dear 1 PM result is out", body: "Verified result.", url: "/draws/nl-dear-1pm%3A2026-12-10", tag: "nl-dear-1pm:2026-12-10" });
    w.handlers.push!(e.event);
    await e.done();
    expect(w.shown[0]).toMatchObject({ title: "Nagaland Dear 1 PM result is out", options: { body: "Verified result.", tag: "nl-dear-1pm:2026-12-10", data: { url: "/draws/nl-dear-1pm%3A2026-12-10" } } });

    let clickDone: Promise<unknown> = Promise.resolve();
    const close = vi.fn();
    w.handlers.notificationclick!({ notification: { close, data: w.shown[0]!.options.data }, waitUntil: (p: Promise<unknown>) => (clickDone = p) });
    await clickDone;
    expect(close).toHaveBeenCalled();
    expect(w.opened).toEqual(["https://app.example.test/draws/nl-dear-1pm%3A2026-12-10"]);
  });

  it.each([["https://evil.example/x"], ["//evil.example/x"], ["/\\evil.example"], [42]])("never opens an off-site url (%s)", async (url) => {
    const w = loadWorker();
    const e = pushEvent({ title: "x", url });
    w.handlers.push!(e.event);
    await e.done();
    expect(w.shown[0]!.options.data.url).toBe("/");
  });

  it("falls back to a generic alert for an unreadable payload", async () => {
    const w = loadWorker();
    const e = pushEvent("{not json");
    w.handlers.push!(e.event);
    await e.done();
    expect(w.shown[0]).toMatchObject({ title: "Dear Draw", options: { body: "A new result is published." } });
  });
});
