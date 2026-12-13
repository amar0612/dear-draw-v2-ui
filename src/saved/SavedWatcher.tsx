import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import type { Result } from "../api/types";
import { deleteAt, savedAlert, unannounced, type SavedNumber, type TallyRow } from "../domain/saved";
import { detectPlatform, showLocal } from "../push/alerts";
import { IconBookmark, IconClose, IconCrown } from "../components/icons";
import { savedStore, toastStore, useSavedToast } from "./store";
import { useSavedTally } from "./useSavedTally";

function notificationsGranted(): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "granted";
}

/**
 * Runs on every page: deletes saved numbers whose window is over, and
 * announces each new result once, in the page and as a notification when
 * the browser allows it. Works while the site is open.
 */
export function SavedWatcher() {
  const { mode } = useApiRuntime();
  const t = useSavedTally();
  const toast = useSavedToast();
  const setToast = toastStore.show;
  const busy = useRef(false);

  useEffect(() => {
    if (t.loading || busy.current) return;
    const store = savedStore();
    const expired = t.items.filter((i) => deleteAt(i, t.defs, t.results) <= t.now.getTime()).map((i) => i.id);

    const byDraw = new Map<string, { result: Result; rows: { item: SavedNumber; row: Extract<TallyRow, { result: Result }> }[] }>();
    for (const item of t.items) {
      for (const row of unannounced(item, t.rows.get(item.id) ?? [])) {
        const g = byDraw.get(row.result.draw_id) ?? { result: row.result, rows: [] };
        g.rows.push({ item, row });
        byDraw.set(row.result.draw_id, g);
      }
    }
    if (byDraw.size) {
      busy.current = true;
      const msgs = [...byDraw.values()].map((g) => savedAlert(g.result, g.rows, mode === "mock"));
      store.markNotified([...byDraw.values()].flatMap((g) => g.rows.map((r) => ({ id: r.item.id, drawId: g.result.draw_id }))));
      const top = msgs.find((m) => m.hits > 0) ?? msgs[msgs.length - 1] ?? null;
      toastStore.show(top);
      if (notificationsGranted()) {
        const p = detectPlatform();
        for (const m of msgs) void showLocal(p, m).catch(() => undefined);
      }
      busy.current = false;
    }
    store.removeMany(expired);
  }, [t.items, t.defs, t.results, t.rows, t.now, t.loading, mode]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => toastStore.show(null), 12_000);
    return () => clearTimeout(id);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className={`toast${toast.hits ? " toast--hit" : ""}`} role="status" data-testid="saved-toast">
      <span className="toast__icon" aria-hidden="true">{toast.hits ? <IconCrown /> : <IconBookmark />}</span>
      <div className="toast__text">
        <strong>{toast.title}</strong>
        <span>{toast.body}</span>
        <Link to="/saved" onClick={() => setToast(null)} className="section__link">Open saved numbers</Link>
      </div>
      <button type="button" className="btn btn--ghost toast__close" aria-label="Dismiss" onClick={() => setToast(null)}>
        <IconClose />
      </button>
    </div>
  );
}
