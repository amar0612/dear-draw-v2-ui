import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DrawDefinition } from "../api/types";
import { resetLang, translate } from "../i18n";
import { onReminderTap, planReminders, setReminder, syncReminders } from "./reminders";
import { ReminderSettings } from "./ReminderSettings";

type Planned = { id: number; title: string; body: string; schedule: { at: Date } };
const phone = vi.hoisted(() => ({
  allowed: "prompt", answer: "granted", waiting: [] as unknown[], tap: null as ((a: unknown) => void) | null
}));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: {
  checkPermissions: async () => ({ display: phone.allowed }),
  requestPermissions: async () => ({ display: (phone.allowed = phone.answer) }),
  getPending: async () => ({ notifications: [...phone.waiting] }),
  cancel: async ({ notifications }: { notifications: { id: number }[] }) => { phone.waiting = phone.waiting.filter((w) => !notifications.some((n) => n.id === (w as Planned).id)); },
  createChannel: async () => undefined,
  schedule: async ({ notifications }: { notifications: Planned[] }) => { phone.waiting.push(...notifications); },
  addListener: async (_: string, f: (a: unknown) => void) => { phone.tap = f; }
} }));

const def = (id: string, name: string, time: string, status = "active") => ({ id, name, state: { code: "NL", name: "Nagaland" }, lottery: "Dear", time_zone: "Asia/Kolkata", status,
  schedule: { local_time: time, days_of_week: [0, 1, 2, 3, 4, 5, 6], effective_from: "2026-11-13" } }) as DrawDefinition;
const DEFS = [def("nl-dear-1pm", "Nagaland Dear 1 PM", "13:00"), def("sk-dear-6pm", "Sikkim Dear 6 PM", "18:00"), def("nl-dear-8pm", "Nagaland Dear 8 PM", "20:00")];
const ALL = DEFS.map((d) => d.id);
const t = (key: Parameters<typeof translate>[1]) => translate("en", key);
const NOW = new Date("2026-12-24T07:40:00Z"); // 1:10 pm in India
const waiting = () => phone.waiting as Planned[];

beforeEach(() => { phone.allowed = "prompt"; phone.answer = "granted"; phone.waiting = []; });
afterEach(() => { cleanup(); for (const id of ["nl-dear-1pm", "sk-dear-6pm", "nl-dear-8pm"] as const) setReminder(id, false); resetLang(); });

describe("reminder plan", () => {
  it("comes 30 minutes after each chosen draw for two weeks, today's included", () => {
    const plan = planReminders(DEFS, ["nl-dear-1pm"], NOW, t);
    expect(plan).toHaveLength(15);
    expect(plan[0]).toMatchObject({ title: "Nagaland Dear 1 PM", extra: { definition: "nl-dear-1pm" } });
    expect(plan[0]!.schedule.at.toISOString()).toBe("2026-12-24T08:00:00.000Z");
    expect(plan[1]!.schedule.at.toISOString()).toBe("2026-12-25T08:00:00.000Z");
  });

  it("never plans the past, a paused draw or two reminders with one id", () => {
    const plan = planReminders([...DEFS.slice(0, 2), def("nl-dear-8pm", "8", "20:00", "paused")], ALL, new Date("2026-12-24T08:00:00Z"), t);
    for (const p of plan) expect(p.schedule.at.getTime()).toBeGreaterThan(Date.parse("2026-12-24T08:00:00Z"));
    expect(plan.some((p) => p.extra.definition === "nl-dear-8pm")).toBe(false);
    const all = planReminders(DEFS, ALL, NOW, t);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) expect(p.id).toBeLessThan(2 ** 31);
    // It cannot know whether the result is out, so it must not say so.
    expect(plan[0]!.body).not.toMatch(/out|published|won|win/i);
  });
});

describe("reminders on the phone", () => {
  it("replaces the old plan, even when changes come quickly", async () => {
    phone.allowed = "granted";
    void syncReminders(DEFS, ALL, NOW, t);
    void syncReminders(DEFS, ALL, NOW, t);
    await syncReminders(DEFS, ["nl-dear-8pm"], NOW, t);
    expect(new Set(waiting().map((w) => w.title))).toEqual(new Set(["Nagaland Dear 8 PM"]));
    expect(waiting()).toHaveLength(14);
    await syncReminders(DEFS, [], NOW, t);
    expect(waiting()).toEqual([]);
  });

  it("never sends anyone to Android's exact alarm page", () => {
    for (const p of planReminders(DEFS, ALL, NOW, t)) expect(p.isExactNotification).toBe(false);
  });

  it("sets nothing without permission", async () => {
    await syncReminders(DEFS, ALL, NOW, t);
    expect(waiting()).toEqual([]);
  });

  it("opens the draw that was tapped, and nothing else", () => {
    const open = vi.fn();
    onReminderTap(open);
    phone.tap!({ notification: { extra: { definition: "sk-dear-6pm" } } });
    phone.tap!({ notification: { extra: { definition: "../about" } } });
    phone.tap!({ notification: {} });
    expect(open.mock.calls).toEqual([["/results/sk-dear-6pm"]]);
  });
});

describe("reminder settings", () => {
  it("offers a test reminder in test builds only, and a new plan leaves it waiting", async () => {
    render(<ReminderSettings />);
    expect(screen.queryByRole("button", { name: /test reminder/ })).toBeNull();
    cleanup();
    vi.stubEnv("VITE_TEST_BUILD", "1");
    render(<ReminderSettings />);
    await userEvent.click(screen.getByRole("button", { name: /test reminder/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(/^Set at/);
    expect(waiting()).toHaveLength(1);
    await syncReminders(DEFS, ["nl-dear-1pm"], NOW, t);
    await syncReminders(DEFS, [], NOW, t);
    expect(waiting().map((w) => w.id)).toEqual([1]);
    vi.unstubAllEnvs();
  });

  it("is off at first, asks once, and remembers the choice", async () => {
    render(<ReminderSettings />);
    const one = screen.getByRole("button", { name: "1 PM" });
    expect(one).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(one);
    await waitFor(() => expect(one).toHaveAttribute("aria-pressed", "true"));
    expect(window.localStorage.getItem("dd.reminders.v1")).toBe('["nl-dear-1pm"]');
    await userEvent.click(one);
    expect(one).toHaveAttribute("aria-pressed", "false");
  });

  it("stays off and says what to do when the phone refuses", async () => {
    phone.answer = "denied";
    render(<ReminderSettings />);
    await userEvent.click(screen.getByRole("button", { name: "8 PM" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Notifications are off/);
    expect(screen.getByRole("button", { name: "8 PM" })).toHaveAttribute("aria-pressed", "false");
  });
});
