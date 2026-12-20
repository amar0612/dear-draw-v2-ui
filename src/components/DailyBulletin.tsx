import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import type { DrawDefinition, Result } from "../api/types";
import { toneOf } from "../app/release";
import { makeDrawId } from "../domain/drawId";
import { displayVerification, headlineTier } from "../domain/drawView";
import { soonest } from "../domain/schedule";
import { checkTicket, prizeAmount } from "../domain/ticketCheck";
import { dayOfWeek, formatDrawDate, formatTime, todayIn, zonedToUtcIso } from "../domain/time";
import { useNow } from "../hooks/useNow";
import { useT } from "../i18n";
import { formatRupees, outcome } from "../ledger/domain";
import { useLedgerEntries } from "../ledger/store";
import { useLedgerResults } from "../ledger/useLedgerResults";
import { VerificationBadge } from "./Badges";

type Status = "out" | "next" | "later" | "waiting" | "noSchedule" | "noDraw";

const shortName = (d: DrawDefinition) => d.name.replace(/^Nagaland /, "");

/** Home bulletin: one card with a swipeable slide per draw and "My tickets today", plus "Check my ticket". */
export function DailyBulletin({ definitions, latest, recent }: { definitions: DrawDefinition[]; latest: Result[]; recent: Result[] | undefined }) {
  const t = useT();
  const now = useNow(30_000);
  const tz = definitions[0]?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, now);
  const next = soonest(definitions, now);
  const trackRef = useRef<HTMLDivElement>(null);

  const slides = definitions.map((d) => {
    const scheduledToday = !!d.schedule && d.schedule.days_of_week.includes(dayOfWeek(today));
    const at = scheduledToday && d.schedule ? zonedToUtcIso(today, d.schedule.local_time, d.time_zone) : null;
    const last = latest.find((r) => r.definition_id === d.id);
    const todays = last && last.draw_id === makeDrawId(d.id, today) ? last : undefined;
    const status: Status = !d.schedule
      ? "noSchedule"
      : todays
        ? "out"
        : !at
          ? "noDraw"
          : Date.parse(at) > now.getTime()
            ? next?.definition.id === d.id ? "next" : "later"
            : "waiting";
    return { d, at, last, todays, status };
  });

  // Open on the draw that matters now: the next one, else the latest result.
  const startAt = Math.max(0, slides.findIndex((s) => s.status === "next" || s.status === "waiting"));
  const [active, setActive] = useState(startAt);
  useEffect(() => {
    const track = trackRef.current;
    const slide = track?.children[startAt] as HTMLElement | undefined;
    if (track && slide) track.scrollLeft = slide.offsetLeft - track.offsetLeft;
    // Only on first show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const x = track.scrollLeft + track.offsetLeft;
    let best = 0;
    Array.from(track.children).forEach((c, i) => {
      const prev = track.children[best] as HTMLElement;
      if (Math.abs((c as HTMLElement).offsetLeft - x) < Math.abs(prev.offsetLeft - x)) best = i;
    });
    setActive(best);
  };
  const goTo = (i: number) => {
    const track = trackRef.current;
    const slide = track?.children[i] as HTMLElement | undefined;
    if (track && slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: "smooth" });
  };

  const names = [...slides.map((s) => shortName(s.d)), t("bul.mineTitle")];

  return (
    <section className="card bul" aria-labelledby="bul-title" data-testid="bulletin">
      <div className="bul__head">
        <h2 className="bul__title" id="bul-title">{t("bul.title")}</h2>
        <p className="bul__date">{formatDrawDate(today)}</p>
      </div>

      <div className="bul__track" ref={trackRef} onScroll={onScroll} aria-label={t("bul.swipe")}>
        {slides.map((s) => (
          <DrawSlide key={s.d.id} {...s} />
        ))}
        <MineSlide today={today} />
      </div>

      <div className="bul__dots" role="group" aria-label={t("bul.swipe")}>
        {names.map((n, i) => (
          <button key={n} type="button" className="bul__dot" aria-current={i === active ? "true" : undefined} aria-label={t("bul.goTo", { name: n })} onClick={() => goTo(i)} />
        ))}
      </div>

      <CheckTicket results={recent} />
    </section>
  );
}

function DrawSlide({ d, at, last, todays, status }: { d: DrawDefinition; at: string | null; last: Result | undefined; todays: Result | undefined; status: Status }) {
  const t = useT();
  const pill = { out: t("bul.out"), next: t("bul.next"), later: null, waiting: t("bul.waiting"), noSchedule: t("bul.noSchedule"), noDraw: t("bul.noDrawToday") }[status];
  const shown = todays ?? last;
  const head = shown ? headlineTier(shown) : undefined;
  return (
    <Link className="bul__slide" data-tone={toneOf(d.id)} data-status={status} to={`/results/${d.id}`} data-testid={`bul-${d.id}`}>
      <div className="bul__row">
        <span className="bul__name">{shortName(d)}</span>
        {pill ? <span className={`bul__pill bul__pill--${status}`}>{pill}</span> : null}
      </div>
      <p className="bul__time">{at ? t("bul.startsAt", { time: formatTime(at, d.time_zone) }) : status === "noSchedule" ? t("bul.noSchedNote") : "\u00a0"}</p>
      {head && shown ? (
        <div className="bul__prize">
          <p className="bul__label">{todays ? t("bul.firstPrize") : t("bul.lastResult", { date: formatDrawDate(shown.draw_date, "short") })}</p>
          <p className="bul__number">{head.entries[0]}</p>
          {todays ? <VerificationBadge verification={displayVerification(todays)} compact /> : null}
        </div>
      ) : (
        <div className="bul__prize bul__prize--empty" />
      )}
      <span className="bul__open">{t("bul.open")} →</span>
    </Link>
  );
}

function MineSlide({ today }: { today: string }) {
  const t = useT();
  const all = useLedgerEntries();
  const entries = useMemo(() => all.filter((e) => e.date === today), [all, today]);
  const { results } = useLedgerResults(entries);
  const rows = entries.map((e) => outcome(e, results.get(makeDrawId(e.drawDef, e.date))));
  const tickets = rows.reduce((s, r) => s + r.entry.count, 0);
  const spent = rows.reduce((s, r) => s + r.cost, 0);
  const won = rows.reduce((s, r) => s + r.won, 0);
  const waiting = rows.filter((r) => r.status === "waiting").length;
  const toCollect = rows.filter((r) => r.status === "won" && !r.entry.claimedAt);
  const collectAmt = toCollect.reduce((s, r) => s + r.won, 0);

  return (
    <div className="bul__slide bul__slide--mine" data-testid="bul-mine">
      <div className="bul__row">
        <span className="bul__name">{t("bul.mineTitle")}</span>
        {tickets ? <span className="bul__pill">{t("bul.mineTickets", { n: tickets })}</span> : null}
      </div>
      {entries.length === 0 ? (
        <>
          <p className="bul__time">{t("bul.mineEmpty")}</p>
          <div className="bul__prize bul__prize--empty" />
          <Link className="bul__open" to="/premium/ledger">{t("bul.mineAdd")} →</Link>
        </>
      ) : (
        <>
          <dl className="bul__stats">
            <div><dt>{t("bul.mineSpent")}</dt><dd>{formatRupees(spent)}</dd></div>
            <div><dt>{t("bul.mineWon")}</dt><dd className={won > 0 ? "is-won" : undefined}>{formatRupees(won)}</dd></div>
            <div><dt>{t("bul.mineWaiting")}</dt><dd>{waiting}</dd></div>
          </dl>
          {toCollect.length ? <p className="bul__collect">{t("bul.mineCollect", { n: toCollect.length, amount: formatRupees(collectAmt) })}</p> : <p className="bul__time">&nbsp;</p>}
          <Link className="bul__open" to="/premium/ledger">{t("bul.mineOpen")} →</Link>
        </>
      )}
    </div>
  );
}

function CheckTicket({ results }: { results: Result[] | undefined }) {
  const t = useT();
  const id = useId();
  const [value, setValue] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const hits = asked !== null && results ? checkTicket(asked, results) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAsked(value);
  };

  const dates = results?.map((r) => r.draw_date).sort() ?? [];
  return (
    <form className="bul__check" onSubmit={submit} data-testid="check-ticket" noValidate>
      <label className="bul__check-title" htmlFor={id}>{t("bul.checkTitle")}</label>
      <div className="bul__check-row">
        <input
          id={id}
          className="bul__input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("bul.checkPlaceholder")}
          aria-label={t("bul.checkLabel")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          maxLength={12}
        />
        <button className="btn btn--primary bul__check-btn" type="submit">{t("bul.checkBtn")}</button>
      </div>
      <div className="bul__check-out" aria-live="polite" data-testid="check-out">
        {asked === null ? (
          <p className="bul__hint">{t("bul.checkHint")}</p>
        ) : !results ? (
          <p className="bul__hint">{t("bul.checkLoading")}</p>
        ) : hits === null ? (
          <p className="bul__hint bul__hint--bad">{t("bul.checkBad")}</p>
        ) : (
          <>
            {hits.length === 0 ? (
              <p className="bul__none">{t("bul.checkNone", { ticket: asked.toUpperCase().trim() })}</p>
            ) : (
              <ul className="bul__hits">
                {hits.map((h) => (
                  <li key={h.result.draw_id}>
                    <Link to={`/draws/${h.result.draw_id}`} className="bul__hit">
                      <span className="bul__hit-draw">{h.result.draw_name.replace(/^Nagaland /, "")} · {formatDrawDate(h.result.draw_date, "short")}</span>
                      {h.seriesDecides ? (
                        <span className="bul__hit-win">{t("bul.checkFirstNoSeries", { first: formatRupees(prizeAmount("first")), cons: formatRupees(prizeAmount("consolation")) })}</span>
                      ) : (
                        <span className="bul__hit-win">{t("bul.checkWon", { amount: formatRupees(h.wins.reduce((s, w) => s + w.amount, 0)), tier: h.wins.map((w) => w.tierLabel).join(" + ") })}</span>
                      )}
                      {h.result.verification !== "verified" ? <span className="bul__hit-note">{t("bul.checkUnverified")}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {dates.length ? <p className="bul__hint">{t("bul.checkScope", { n: results.length, from: formatDrawDate(dates[0] ?? "", "short"), to: formatDrawDate(dates[dates.length - 1] ?? "", "short") })}</p> : null}
          </>
        )}
      </div>
    </form>
  );
}
