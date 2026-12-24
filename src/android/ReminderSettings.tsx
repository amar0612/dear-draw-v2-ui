import { useEffect, useState } from "react";
import { RELEASE_1_DRAWS, type Release1DrawId } from "../app/release";
import { BellArt } from "../components/layout/topArt";
import { useT } from "../i18n";
import { askPermission, isAllowed, setReminder, useReminders } from "./reminders";

/** One switch per draw. Android asks for permission the first time one is turned on. */
export function ReminderSettings() {
  const t = useT();
  const on = useReminders();
  const [blocked, setBlocked] = useState(false);

  // Notifications can be turned off or on in the phone's settings while the app is away.
  useEffect(() => {
    const check = () => { if (on.length) void isAllowed().then((ok) => setBlocked(!ok), () => undefined); };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [on]);

  async function toggle(id: Release1DrawId) {
    if (on.includes(id)) return setReminder(id, false);
    const ok = await askPermission().catch(() => false);
    setBlocked(!ok);
    if (ok) setReminder(id, true);
  }

  return (
    <section className="prefs__row prefs__row--open">
      <BellArt /><span><b>{t("an.remind")}</b>{t("an.remindText")}</span>
      <div role="group" aria-label={t("an.remind")}>
        {RELEASE_1_DRAWS.map((d) => <button type="button" key={d.id} aria-pressed={on.includes(d.id)} onClick={() => void toggle(d.id)}>{d.short}</button>)}
      </div>
      {blocked ? <p className="prefs__note" role="status">{t("an.remindBlocked")}</p> : null}
    </section>
  );
}
