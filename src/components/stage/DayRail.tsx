import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useResultsHistory } from "../../api/queries";
import { headlineTier } from "../../domain/drawView";
import { addDays, dayOfWeek } from "../../domain/time";
import { useResultText } from "../../i18n/format";

const DAYS = 14;

/** A fortnight of this draw as ticket stubs, newest first, each with its published 1st prize number. */
export function DayRail({ definitionId, date, today, hrefFor }: { definitionId: string; date: string; today: string; hrefFor: (date: string) => string }) {
  const { t, date: say, weekday } = useResultText();
  // Older days get a window around them; recent ones share one window, so stepping does not refetch.
  const to = date > addDays(today, -DAYS) ? today : addDays(date, 4);
  const from = addDays(to, 1 - DAYS);
  const q = useResultsHistory({ definition: definitionId, from, to }, 100);
  const rail = useRef<HTMLDivElement>(null);
  const results = q.data?.pages.flatMap((p) => p.data) ?? [];

  useEffect(() => {
    const el = rail.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [date, to]);

  return (
    <nav className="rail" aria-label={t("r.recentDays")} ref={rail}>
      {Array.from({ length: DAYS }, (_, i) => addDays(to, -i)).map((d) => {
        const r = results.find((x) => x.draw_date === d && x.definition_id === definitionId);
        const number = r ? headlineTier(r)?.entries[0] : undefined;
        return (
          <Link key={d} to={hrefFor(d)} className="rail__stub" aria-current={d === date ? "date" : undefined} aria-label={number ? t("r.dayPrize", { date: say(d), number }) : say(d)}>
            <span>{d === today ? t("r.today") : weekday(dayOfWeek(d))}</span>
            <b>{Number(d.slice(8))}</b>
            <small>{number ?? "–"}</small>
          </Link>
        );
      })}
    </nav>
  );
}
