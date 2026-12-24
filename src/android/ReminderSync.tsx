import { useEffect } from "react";
import { useDefinitions } from "../api/queries";
import { translate, useLang } from "../i18n";
import { syncReminders, useReminders } from "./reminders";

/** Keeps the phone's reminders in step with the published schedule, the choice in Settings and the language. */
export function ReminderSync() {
  const definitions = useDefinitions().data?.data;
  const reminders = useReminders();
  const lang = useLang();
  useEffect(() => {
    if (definitions) syncReminders(definitions, reminders, new Date(), (key, vars) => translate(lang, key, vars)).catch(() => undefined);
  }, [definitions, reminders, lang]);
  return null;
}
