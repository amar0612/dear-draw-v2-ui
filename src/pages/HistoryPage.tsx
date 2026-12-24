import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useResultsHistory } from "../api/queries";
import type { Result } from "../api/types";
import { toneOf } from "../app/release";
import { RESULTS_ONLY } from "../app/features";
import { useResultText } from "../i18n/format";
import { AdSlot } from "../components/AdSlot";
import { NumberTiles } from "../components/home/NumberTiles";
import { TimeTrain } from "../components/stage/TimeTrain";
import { EmptyBlock, ErrorBlock } from "../components/StatusBlocks";
import { VerifiedTick } from "../components/Badges";
import { IconChevronRight, IconSearch, IconSparkle } from "../components/icons";
import { headlineTier } from "../domain/drawView";
import { DEFINITION_ID_RE } from "../domain/drawId";
import { ENTRY_RE, normaliseEntry, numberPath } from "../domain/numberHistory";
import { addDays, dayOfWeek, isCalendarDate, todayIn } from "../domain/time";

const TZ = "Asia/Kolkata";
const MONTH_RE = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
/** Monday first. */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

function monthOf(date: string): string {
  return date.slice(0, 7);
}
function firstOf(month: string): string {
  return `${month}-01`;
}
function lastOf(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return addDays(firstOf(m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`), -1);
}
function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const i = y * 12 + (m - 1) + by;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** Archive: a month calendar of published results, a date jump and a number check. */
export function HistoryPage() {
  const { t, date: say, month: monthLabel, weekday } = useResultText();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const today = todayIn(TZ);
  const [travel, setTravel] = useState<"back" | "on" | null>(null);

  const defParam = sp.get("definition");
  const definition = defParam && DEFINITION_ID_RE.test(defParam) ? defParam : undefined;
  const dayParam = sp.get("day");
  const day = dayParam && isCalendarDate(dayParam) && dayParam <= today ? dayParam : undefined;
  const monthParam = sp.get("month");
  const month =
    monthParam && MONTH_RE.test(monthParam) && monthParam <= monthOf(today) ? monthParam : day ? monthOf(day) : monthOf(today);

  function go(next: { definition?: string; month?: string; day?: string }) {
    const p = new URLSearchParams();
    if (next.definition) p.set("definition", next.definition);
    if (next.month) p.set("month", next.month);
    if (next.day) p.set("day", next.day);
    setSp(p);
  }

  const from = firstOf(month);
  const to = lastOf(month) < today ? lastOf(month) : today;
  const q = useResultsHistory({ definition, from, to }, 100);
  // A month holds at most ~93 draws; fetch any further page so every day is filled.
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && !q.isFetchNextPageError) void q.fetchNextPage();
  }, [q]);

  const byDate = useMemo(() => {
    const m = new Map<string, Result[]>();
    for (const r of q.data?.pages.flatMap((p) => p.data) ?? []) m.set(r.draw_date, [...(m.get(r.draw_date) ?? []), r]);
    for (const rows of m.values()) rows.sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? "") || a.draw_name.localeCompare(b.draw_name, "en", { numeric: true }));
    return m;
  }, [q.data]);

  // With no day chosen, open on the newest day that has a result: today is empty until its first draw.
  const newest = [...byDate.keys()].sort().at(-1);
  const selected = day && monthOf(day) === month ? day : newest ?? (month === monthOf(today) ? today : undefined);

  const days: (string | null)[] = [];
  const lead = (dayOfWeek(from) + 6) % 7; // Monday first
  for (let i = 0; i < lead; i++) days.push(null);
  for (let d = from; d <= lastOf(month); d = addDays(d, 1)) days.push(d);

  const dayRows = selected ? byDate.get(selected) ?? [] : [];

  const others = [...byDate.keys()].filter((d) => d !== selected);

  return (
    <div className="archive">
      <TimeTrain
        month={month}
        label={monthLabel(month)}
        definition={definition}
        canGoOn={month < monthOf(today)}
        travel={travel}
        onMonth={(by) => {
          setTravel(by < 0 ? "back" : "on");
          go({ definition, month: shiftMonth(month, by) });
        }}
        onDraw={(id) => go({ definition: id, month, day })}
      />

      <section className="card card--flat calendar" aria-label={t("r.calendar")} aria-busy={q.isFetching}>
        <div className="calendar__grid" role="grid" aria-label={monthLabel(month)}>
          {WEEKDAYS.map((w) => (
            <span key={w} className="calendar__wd" role="columnheader">
              {weekday(w)}
            </span>
          ))}
          {days.map((d, i) =>
            d === null ? (
              <span key={`b${i}`} className="calendar__blank" aria-hidden="true" />
            ) : (
              <button
                key={d}
                type="button"
                className="calendar__day"
                aria-pressed={d === selected}
                aria-current={d === today ? "date" : undefined}
                aria-label={t("r.dayCount", { date: say(d), n: (byDate.get(d) ?? []).length })}
                disabled={d > today}
                data-testid="calendar-day"
                onClick={() => go({ definition, month, day: d })}
              >
                <span className="calendar__num">{Number(d.slice(8))}</span>
                <span className="calendar__dots" aria-hidden="true">
                  {(byDate.get(d) ?? []).map((r) => (
                    <span key={r.draw_id} className="calendar__dot" data-tone={toneOf(r.definition_id)} />
                  ))}
                </span>
              </button>
            )
          )}
        </div>
        {!RESULTS_ONLY && others.length ? (
          <button type="button" className="btn archive__lucky" onClick={() => go({ definition, month, day: others[Math.floor(Math.random() * others.length)] })}>
            <IconSparkle aria-hidden="true" /> Take me to a random day
          </button>
        ) : null}
      </section>

      <section className="section" aria-labelledby="day-results" aria-busy={q.isFetching}>
        {q.isError && !q.isFetchNextPageError ? (
          <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
        ) : selected ? (
          <>
            <h2 className="section__title" id="day-results">
              {say(selected)}
            </h2>
            {q.isPending ? (
              <p className="card__meta">{t("r.loading")}</p>
            ) : dayRows.length ? (
              <ul className="archive__day" key={selected}>
                {dayRows.map((r, i) => (
                  <li key={r.draw_id}>
                    <DayPass result={r} index={i} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyBlock title={t("r.noneDay")}>
                {t("r.noneDayText")}
              </EmptyBlock>
            )}
          </>
        ) : (
          <p className="card__meta" id="day-results">
            {t("r.tapDay")}
          </p>
        )}
      </section>

      <GoToDate key={selected ?? ""} today={today} value={selected ?? ""} onGo={(d) => go({ definition, month: monthOf(d), day: d })} />
      {RESULTS_ONLY ? null : <CheckNumber onCheck={(entry) => navigate(numberPath(entry))} />}
      {dayRows.length ? <AdSlot after={4} /> : null}
    </div>
  );
}

/** One draw of the chosen day, as a ticket that opens its full sheet. */
function DayPass({ result, index }: { result: Result; index: number }) {
  const { tier } = useResultText();
  const head = headlineTier(result);
  return (
    <Link to={`/draws/${encodeURIComponent(result.draw_id)}`} className="pass" data-tone={toneOf(result.definition_id)} data-testid="result-row" style={{ "--i": index } as CSSProperties}>
      <span className="pass__top">
        <span>
          {result.draw_name} <VerifiedTick result={result} compact /> <small>{head ? tier(head.label) : null}{result.provenance.version > 1 ? ` · v${result.provenance.version}` : ""}</small>
        </span>
        <IconChevronRight aria-hidden="true" />
      </span>
      {head?.entries.map((e) => <NumberTiles key={e} value={e} />)}
    </Link>
  );
}

function GoToDate({ today, value, onGo }: { today: string; value: string; onGo: (date: string) => void }) {
  const { t } = useResultText();
  const [date, setDate] = useState(value);
  const valid = isCalendarDate(date) && date <= today;
  return (
    <form
      className="card card--flat filters"
      aria-label={t("r.goDate")}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (valid) onGo(date);
      }}
    >
      <div className="filters__fields">
        <label className="field field--full">
          <span className="field__label">{t("r.goDate")}</span>
          <input className="input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <button type="submit" className="btn field--full" disabled={!valid}>
          {t("r.showResults")}
        </button>
      </div>
    </form>
  );
}

function CheckNumber({ onCheck }: { onCheck: (entry: string) => void }) {
  const [raw, setRaw] = useState("");
  const entry = normaliseEntry(raw);
  const valid = entry.length > 0 && ENTRY_RE.test(entry);
  return (
    <form
      className="card card--flat filters filters--check"
      aria-label="Check a number"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (valid) onCheck(entry);
      }}
    >
      <div className="filters__fields">
        <label className="field field--full">
          <span className="field__label">Check a number</span>
          <input
            className="input"
            inputMode="text"
            autoCapitalize="characters"
            placeholder="e.g. 42590 or 44X 42590"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn--primary field--full" disabled={!valid}>
          <IconSearch /> Find every date it won
        </button>
      </div>
    </form>
  );
}
