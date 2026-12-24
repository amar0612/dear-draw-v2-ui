import { LocalNotifications } from "@capacitor/local-notifications";
import { useSyncExternalStore } from "react";
import type { DrawDefinition } from "../api/types";
import { isRelease1Draw, RELEASE_1_DRAWS, type Release1DrawId } from "../app/release";
import { scheduledBetween } from "../domain/schedule";
import type { T } from "../i18n";

/**
 * Result reminders: notifications this phone makes for itself at a set time after a draw. No server is
 * involved, so a reminder says it is time to look and never that a result is out.
 */

/** How long after the draw the reminder comes. */
export const REMIND_AFTER_MS = 30 * 60_000;
/** Set this far ahead and renewed whenever the app opens, so an app nobody opens goes quiet. */
export const REMIND_DAYS = 14;
const KEY = "dd.reminders.v1";
const CHANNEL = "result-reminders";

function read(): readonly Release1DrawId[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? RELEASE_1_DRAWS.map((d) => d.id).filter((id) => v.includes(id)) : [];
  } catch {
    return [];
  }
}

let chosen = read();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };

export const useReminders = () => useSyncExternalStore(subscribe, () => chosen);

export function setReminder(id: Release1DrawId, on: boolean) {
  const next = RELEASE_1_DRAWS.map((d) => d.id).filter((d) => (d === id ? on : chosen.includes(d)));
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
  chosen = next;
  listeners.forEach((l) => l());
}

/** True when this phone lets the app notify, asking first if it may. */
export async function askPermission(): Promise<boolean> {
  const { display } = await LocalNotifications.checkPermissions();
  return (display === "granted" ? display : (await LocalNotifications.requestPermissions()).display) === "granted";
}

export const isAllowed = async () => (await LocalNotifications.checkPermissions()).display === "granted";

/** The reminders due in the next two weeks, from the published schedule. A paused draw has none. */
export function planReminders(defs: DrawDefinition[], ids: readonly string[], now: Date, t: T) {
  return defs.filter((d) => ids.includes(d.id)).flatMap((d) => {
    const nth = RELEASE_1_DRAWS.findIndex((r) => r.id === d.id) + 1;
    // Starts one delay earlier: a draw may be over while its reminder is still to come.
    return scheduledBetween(d, new Date(now.getTime() - REMIND_AFTER_MS), new Date(now.getTime() + REMIND_DAYS * 86_400_000)).map((s) => ({
      id: nth * 1_000_000 + Math.floor(Date.parse(s.at) / 86_400_000),
      title: d.name,
      body: t("an.remindBody"),
      channelId: CHANNEL,
      // Otherwise the plugin opens Android's "Alarms and reminders" page, whose switch is dead without the permission this app leaves out.
      isExactNotification: false,
      schedule: { at: new Date(Date.parse(s.at) + REMIND_AFTER_MS), allowWhileIdle: true },
      extra: { definition: d.id }
    }));
  });
}

const TEST_ID = 1;

/** Test builds only: one reminder a minute from now, set the same way as the real ones. */
export async function sendTestReminder(now: Date, t: T) {
  await LocalNotifications.createChannel({ id: CHANNEL, name: t("an.remind"), importance: 3 });
  await LocalNotifications.schedule({ notifications: [{
    id: TEST_ID, title: "Nagaland Dear 1 PM", body: t("an.remindBody"), channelId: CHANNEL, isExactNotification: false,
    schedule: { at: new Date(now.getTime() + 60_000), allowWhileIdle: true }, extra: { definition: "nl-dear-1pm" }
  }] });
}

let queue: Promise<unknown> = Promise.resolve();

/** Replaces every waiting reminder with the current plan. Calls run one after another. */
export function syncReminders(defs: DrawDefinition[], ids: readonly string[], now: Date, t: T): Promise<unknown> {
  queue = queue.catch(() => undefined).then(async () => {
    const notifications = (await LocalNotifications.getPending()).notifications.filter((n) => n.id !== TEST_ID);
    if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    if (!ids.length || !(await isAllowed())) return;
    await LocalNotifications.createChannel({ id: CHANNEL, name: t("an.remind"), importance: 3 });
    const plan = planReminders(defs, ids, now, t);
    if (plan.length) await LocalNotifications.schedule({ notifications: plan });
  });
  return queue;
}

/** Tapping a reminder opens that draw's page. */
export function onReminderTap(open: (path: string) => void) {
  void LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    const id = String((notification.extra as { definition?: unknown } | null)?.definition);
    if (isRelease1Draw(id)) open(`/results/${id}`);
  });
}
