import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { useApiRuntime } from "../api/context";
import { useDefinitions, useLatestResults } from "../api/queries";
import type { DrawDefinition, Result } from "../api/types";
import { isRelease1Draw } from "../app/release";
import { PageHead } from "../components/PageHead";
import { EmptyBlock, ErrorBlock } from "../components/StatusBlocks";
import { IconChevronLeft, IconChevronRight, IconCrown, IconHourglass, IconPlus, IconStore, IconTrash } from "../components/icons";
import { addDays, formatDrawDate, todayIn } from "../domain/time";
import {
  byCounter, COUNTER_NAME_MAX, datesIn, deleteOn, drawIdOf, formatRupees, KEEP_DAYS, lastNumber, MAX_TICKETS_PER_ENTRY, outcome, parseEntry,
  periodRange, ticketNumbers, toCsv, totals, type EntryOutcome, type Period, type PrizeTable
} from "../ledger/domain";
import { ledgerStore, useLedgerEntries, usePrizeTable } from "../ledger/store";
import { useLedgerResults } from "../ledger/useLedgerResults";
import { DashboardTabs } from "../premium/components/DashboardTabs";
import { DemoNotice } from "../premium/components/DemoNotice";
import { useNow } from "../hooks/useNow";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = (name: string) => name.replace(/^Nagaland /, "");

function monthLabel(ym: string): string {
  return new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

function AddTickets({ defs, today, counters }: { defs: DrawDefinition[]; today: string; counters: string[] }) {
  const id = useId();
  const [date, setDate] = useState(today);
  const [picked, setDrawDef] = useState("");
  const drawDef = picked || (defs[defs.length - 1]?.id ?? "");
  const [series, setSeries] = useState("");
  const [from, setFrom] = useState("");
  const [count, setCount] = useState("1");
  const [price, setPrice] = useState("");
  const [counter, setCounter] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseEntry({ date, drawDef, series, from, count, price, counter });
    if (typeof parsed === "string") return setMsg({ ok: false, text: parsed });
    if (parsed.date < addDays(today, -KEEP_DAYS + 1)) return setMsg({ ok: false, text: `The ledger keeps ${KEEP_DAYS} days. Choose a draw date within that.` });
    ledgerStore().add({ ...parsed, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, addedAt: new Date().toISOString() });
    const n = ticketNumbers(parsed).length;
    setMsg({ ok: true, text: `Added ${n} ticket${n === 1 ? "" : "s"} for ${formatDrawDate(parsed.date, "short")}.` });
    setFrom("");
    setCount("1");
  }

  return (
    <form className="card ledger-form" onSubmit={onSubmit} noValidate data-testid="ledger-form">
      <h2 className="ledger-h2">Add tickets</h2>
      <div className="ledger-grid">
        <label className="ledger-field"><span>Draw date</span>
          <input type="date" value={date} max={addDays(today, 7)} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="ledger-field"><span>Series (optional)</span>
          <input value={series} placeholder="67Z" maxLength={4} autoComplete="off" onChange={(e) => setSeries(e.target.value.toUpperCase())} />
        </label>
        <label className="ledger-field"><span>First ticket number</span>
          <input value={from} placeholder="00000" inputMode="numeric" maxLength={6} autoComplete="off" onChange={(e) => setFrom(e.target.value.replace(/\D/g, ""))} data-testid="ledger-from" />
        </label>
        <label className="ledger-field"><span>How many tickets</span>
          <input value={count} inputMode="numeric" maxLength={3} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="ledger-field"><span>Price per ticket (₹)</span>
          <input value={price} inputMode="decimal" placeholder="0" onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} data-testid="ledger-price" />
        </label>
        <label className="ledger-field"><span>Ticket counter</span>
          <input value={counter} list={`${id}-c`} maxLength={COUNTER_NAME_MAX} placeholder="Shop name" autoComplete="off" onChange={(e) => setCounter(e.target.value)} />
          <datalist id={`${id}-c`}>{counters.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
      </div>
      <fieldset className="ledger-fieldset">
        <legend className="hud-label">Draw</legend>
        <div className="chips">
          {defs.map((d) => (
            <button type="button" key={d.id} className="chip" aria-pressed={drawDef === d.id} onClick={() => setDrawDef(d.id)}>{short(d.name)}</button>
          ))}
        </div>
      </fieldset>
      <p className="card__meta">Consecutive tickets: enter the first number and how many (up to {MAX_TICKETS_PER_ENTRY}). Kept on this phone only and deleted {KEEP_DAYS} days after the draw.</p>
      <button type="submit" className="btn btn--primary"><IconPlus aria-hidden="true" /> Add to ledger</button>
      {msg ? <p className={msg.ok ? "alerts__status" : "field__error"} role={msg.ok ? "status" : "alert"}>{msg.text}</p> : null}
    </form>
  );
}

function Calendar({ month, setMonth, selected, onSelect, dayNet, today }: {
  month: string; setMonth: (m: string) => void; selected: string; onSelect: (d: string) => void; dayNet: Map<string, { net: number; waiting: boolean }>; today: string;
}) {
  const first = `${month}-01`;
  const [, last] = periodRange("month", first);
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const days = datesIn(first, last);
  const shift = (n: number) => setMonth(addDays(`${month}-15`, n * 30).slice(0, 7));
  return (
    <section className="card ledger-cal" aria-label="Calendar">
      <div className="ledger-cal__head">
        <button type="button" className="btn btn--ghost" aria-label="Previous month" onClick={() => shift(-1)}><IconChevronLeft /></button>
        <h2 className="ledger-h2">{monthLabel(month)}</h2>
        <button type="button" className="btn btn--ghost" aria-label="Next month" onClick={() => shift(1)}><IconChevronRight /></button>
      </div>
      <div className="ledger-cal__grid" role="grid">
        {WEEKDAYS.map((w) => <span key={w} className="ledger-cal__wd" role="columnheader">{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const info = dayNet.get(d);
          const tone = !info ? "" : info.waiting && info.net <= 0 ? " is-wait" : info.net > 0 ? " is-up" : info.net < 0 ? " is-down" : " is-even";
          return (
            <button
              key={d} type="button" role="gridcell"
              className={`ledger-cal__day${tone}${d === selected ? " is-sel" : ""}${d === today ? " is-today" : ""}`}
              aria-pressed={d === selected}
              aria-label={`${formatDrawDate(d, "long")}${info ? `, net ${formatRupees(info.net)}` : ""}`}
              onClick={() => onSelect(d)}
            >
              <span>{Number(d.slice(8))}</span>
              {info ? <i aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <p className="card__meta ledger-cal__key"><span className="k is-up" /> profit <span className="k is-down" /> loss <span className="k is-wait" /> waiting for result</p>
    </section>
  );
}

function Summary({ rows, label }: { rows: EntryOutcome[]; label: string }) {
  const t = totals(rows);
  return (
    <div className="ledger-sum" data-testid="ledger-summary">
      <div><span>Spent</span><b>{formatRupees(t.spent)}</b></div>
      <div><span>Won</span><b className="is-gold">{formatRupees(t.won)}</b></div>
      <div><span>{t.net >= 0 ? "Profit" : "Loss"}</span><b className={t.net >= 0 ? "is-up" : "is-down"} data-testid="ledger-net">{formatRupees(t.net)}</b></div>
      <div><span>Winning tickets</span><b>{t.winningTickets} / {t.tickets}</b></div>
      <p className="card__meta">
        {label}.{t.waiting ? ` ${t.waiting} entr${t.waiting === 1 ? "y is" : "ies are"} waiting for a result.` : ""}
        {t.unpriced ? ` ${t.unpriced} winning ticket${t.unpriced === 1 ? " has" : "s have"} no prize amount set: add it in the prize table below.` : ""}
        {t.provisional ? " Includes provisional results that can still change." : ""}
      </p>
    </div>
  );
}

function EntryRow({ r, drawName }: { r: EntryOutcome; drawName: string }) {
  const e = r.entry;
  const range = ticketNumbers(e).length > 1 ? `${e.series ? `${e.series} ` : ""}${e.from}–${lastNumber(e)}` : `${e.series ? `${e.series} ` : ""}${e.from}`;
  return (
    <li className={`ledger-entry is-${r.status}`} data-testid="ledger-entry" data-status={r.status}>
      <div className="ledger-entry__main">
        <span className="ledger-entry__tickets">{range}</span>
        <span className="ledger-entry__meta">
          {drawName} · {ticketNumbers(e).length} × {formatRupees(e.price)} = {formatRupees(r.cost)}
          {e.counter ? <> · <IconStore className="inline-icon" aria-hidden="true" /> {e.counter}</> : null}
        </span>
        {r.status === "waiting" ? (
          <span className="ledger-entry__state"><IconHourglass className="inline-icon" aria-hidden="true" /> Waiting for the result</span>
        ) : r.status === "won" ? (
          <ul className="ledger-wins">
            {r.wins.map((w) => (
              <li key={w.ticket}><IconCrown className="inline-icon" aria-hidden="true" /> {w.ticket} · {w.tierLabel} · {w.amount === null ? "amount not set" : formatRupees(w.amount)}</li>
            ))}
            {r.provisional ? <li className="ledger-wins__note">Provisional result: can still change.</li> : null}
          </ul>
        ) : (
          <span className="ledger-entry__state">No winning ticket</span>
        )}
      </div>
      <div className="ledger-entry__side">
        <b className={r.won - r.cost >= 0 ? "is-up" : "is-down"}>{r.status === "waiting" ? formatRupees(-r.cost) : formatRupees(r.won - r.cost)}</b>
        <button type="button" className="btn btn--ghost" aria-label={`Remove ${range}`} onClick={() => ledgerStore().remove(e.id)}><IconTrash /></button>
      </div>
    </li>
  );
}

function PlChart({ dates, rows }: { dates: string[]; rows: EntryOutcome[] }) {
  const per = dates.map((d) => ({ d, net: totals(rows.filter((r) => r.entry.date === d)).net }));
  const max = Math.max(1, ...per.map((p) => Math.abs(p.net)));
  return (
    <figure className="ledger-chart" aria-label="Profit and loss by day">
      <figcaption className="hud-label">Profit / loss by day</figcaption>
      <div className="ledger-pl">
        {per.map((p) => (
          <div key={p.d} className="ledger-pl__col" title={`${formatDrawDate(p.d, "short")}: ${formatRupees(p.net)}`}>
            <span className="ledger-pl__up">{p.net > 0 ? <i style={{ height: `${(p.net / max) * 100}%` }} /> : null}</span>
            <span className="ledger-pl__down">{p.net < 0 ? <i style={{ height: `${(-p.net / max) * 100}%` }} /> : null}</span>
            <small>{Number(p.d.slice(8))}</small>
          </div>
        ))}
      </div>
    </figure>
  );
}

function CounterChart({ rows }: { rows: EntryOutcome[] }) {
  const list = byCounter(rows);
  if (!list.length) return null;
  const max = Math.max(1, ...list.flatMap((c) => [c.spent, c.won]));
  return (
    <figure className="ledger-chart" aria-label="Spent and won by ticket counter">
      <figcaption className="hud-label">By ticket counter</figcaption>
      <ul className="ledger-counters">
        {list.map((c) => (
          <li key={c.counter}>
            <span className="ledger-counters__name"><IconStore className="inline-icon" aria-hidden="true" /> {c.counter} <small>{c.tickets} tickets</small></span>
            <span className="ledger-bar is-spent"><i style={{ width: `${(c.spent / max) * 100}%` }} /><em>Spent {formatRupees(c.spent)}</em></span>
            <span className="ledger-bar is-won"><i style={{ width: `${(c.won / max) * 100}%` }} /><em>Won {formatRupees(c.won)}</em></span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function PrizeTableCard({ results, prizes }: { results: Map<string, Result>; prizes: PrizeTable }) {
  const tiers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of results.values()) for (const t of r.tiers) if (!seen.has(t.id)) seen.set(t.id, t.label);
    return [...seen.entries()];
  }, [results]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  if (!tiers.length) return null;
  const value = (id: string) => draft[id] ?? (prizes[id] !== undefined ? String(prizes[id]) : "");
  function save(e: FormEvent) {
    e.preventDefault();
    const next: PrizeTable = {};
    for (const [id] of tiers) {
      const n = Number(value(id));
      if (value(id).trim() !== "" && Number.isFinite(n) && n >= 0) next[id] = n;
    }
    ledgerStore().setPrizes(next);
    setDraft({});
    setSaved(true);
  }
  return (
    <form className="card ledger-prizes" onSubmit={save}>
      <h2 className="ledger-h2">Prize table</h2>
      <p className="card__meta">The results service does not publish prize amounts. Enter the amount for each prize from the official ticket or result sheet; winnings are worked out from these.</p>
      <div className="ledger-grid">
        {tiers.map(([id, label]) => (
          <label key={id} className="ledger-field"><span>{label} (₹)</span>
            <input inputMode="decimal" value={value(id)} placeholder="Not set" onChange={(e) => { setSaved(false); setDraft({ ...draft, [id]: e.target.value.replace(/[^\d.]/g, "") }); }} />
          </label>
        ))}
      </div>
      <button type="submit" className="btn">Save prize amounts</button>
      {saved ? <p className="alerts__status" role="status">Prize amounts saved on this phone.</p> : null}
    </form>
  );
}

function download(name: string, text: string, type: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

function Exporter({ rows, period, range, drawName }: { rows: EntryOutcome[]; period: Period; range: [string, string]; drawName: (id: string) => string }) {
  const [note, setNote] = useState<string | null>(null);
  const name = `dear-draw-ledger-${period}-${range[0]}${range[0] === range[1] ? "" : `-to-${range[1]}`}`;
  const csv = () => toCsv(rows, drawName);
  return (
    <div className="ledger-export">
      <button type="button" className="btn" disabled={!rows.length} onClick={() => setNote(download(`${name}.csv`, csv(), "text/csv;charset=utf-8") ? "CSV file saved." : "This browser could not save the file. Use Copy CSV.")}>Export CSV</button>
      <button type="button" className="btn" disabled={!rows.length} onClick={() => {
        document.documentElement.classList.add("print-ledger");
        const done = () => { document.documentElement.classList.remove("print-ledger"); window.removeEventListener("afterprint", done); };
        window.addEventListener("afterprint", done);
        try { window.print(); setNote("Choose “Save as PDF” in the print screen."); } catch { done(); setNote("Printing is not available here."); }
        setTimeout(done, 60_000);
      }}>Export PDF</button>
      <button type="button" className="btn btn--ghost" disabled={!rows.length} onClick={() => {
        void navigator.clipboard?.writeText(csv()).then(() => setNote("CSV copied: paste it into a spreadsheet."), () => setNote("Copy is not available here."));
      }}>Copy CSV</button>
      {note ? <p className="alerts__status" role="status">{note}</p> : null}
    </div>
  );
}

export function LedgerPage() {
  const { clock, mode } = useApiRuntime();
  const now = useNow(60_000);
  const defsQ = useDefinitions();
  const defs = useMemo(() => (defsQ.data?.data ?? []).filter((d) => isRelease1Draw(d.id)), [defsQ.data]);
  const tz = defs[0]?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, clock ? clock() : now);
  const entries = useLedgerEntries();
  const prizes = usePrizeTable();
  const { results, error } = useLedgerResults(entries);
  const latest = useLatestResults();
  const tierSource = useMemo(() => {
    const m = new Map(results);
    for (const r of latest.data?.data ?? []) if (!m.has(r.draw_id)) m.set(r.draw_id, r);
    return m;
  }, [results, latest.data]);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>("day");

  useEffect(() => { ledgerStore().purge(today); }, [today]);

  const drawName = (id: string) => short(defs.find((d) => d.id === id)?.name ?? id);
  const all = useMemo(() => entries.map((e) => outcome(e, results.get(drawIdOf(e)), prizes)), [entries, results, prizes]);
  const dayNet = useMemo(() => {
    const m = new Map<string, { net: number; waiting: boolean }>();
    for (const r of all) {
      const v = m.get(r.entry.date) ?? { net: 0, waiting: false };
      v.net = Math.round((v.net + (r.status === "waiting" ? -r.cost : r.won - r.cost)) * 100) / 100;
      if (r.status === "waiting") v.waiting = true;
      m.set(r.entry.date, v);
    }
    return m;
  }, [all]);
  const range = periodRange(period, selected);
  const inRange = all.filter((r) => r.entry.date >= range[0] && r.entry.date <= range[1]).sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.entry.drawDef.localeCompare(b.entry.drawDef));
  const counters = [...new Set(entries.map((e) => e.counter).filter(Boolean))];
  const label = period === "day" ? formatDrawDate(selected, "long") : `${formatDrawDate(range[0], "short")} to ${formatDrawDate(range[1], "short")}`;
  const byDraw = defs.map((d) => ({ def: d, rows: inRange.filter((r) => r.entry.drawDef === d.id) })).filter((g) => g.rows.length);

  return (
    <div className="premium-page">
      <DemoNotice />
      <DashboardTabs side="customer" />
      <PageHead
        eyebrow="Premium · Customer"
        title="My ledger"
        lede={`Tickets you bought, by date and draw: what you spent, which tickets won and your profit or loss. Kept on this phone only; each day is deleted ${KEEP_DAYS} days after its draw.`}
      />
      {mode === "mock" ? <p className="card__meta ledger-demo">Results here are synthetic demo data, so wins shown are not real.</p> : null}

      <Calendar month={month} setMonth={setMonth} selected={selected} onSelect={(d) => { setSelected(d); setPeriod("day"); }} dayNet={dayNet} today={today} />

      <section className="card ledger-view ledger-report" aria-label="Ledger report">
        <div className="chips" role="group" aria-label="Period">
          {(["day", "week", "month"] as const).map((p) => (
            <button type="button" key={p} className="chip" aria-pressed={period === p} onClick={() => setPeriod(p)}>{p === "day" ? "Day" : p === "week" ? "Week" : "Month"}</button>
          ))}
        </div>
        <h2 className="ledger-h2">{label}</h2>
        <p className="ledger-print-only">Dear Draw ledger · {label}{mode === "mock" ? " · synthetic demo data, not real results" : ""}</p>
        {inRange.length ? (
          <>
            <Summary rows={inRange} label={period === "day" ? "End of the day" : period === "week" ? "This week" : "This month"} />
            {period !== "day" ? <PlChart dates={datesIn(range[0], range[1])} rows={inRange} /> : null}
            <CounterChart rows={inRange} />
            {period === "day" ? (
              byDraw.map((g) => {
                const t = totals(g.rows);
                return (
                  <div key={g.def.id} className="ledger-draw">
                    <h3 className="ledger-draw__head"><span>{short(g.def.name)}</span><b className={t.net >= 0 ? "is-up" : "is-down"}>End of draw: {formatRupees(t.net)}</b></h3>
                    <ul className="ledger-list">{g.rows.map((r) => <EntryRow key={r.entry.id} r={r} drawName={short(g.def.name)} />)}</ul>
                  </div>
                );
              })
            ) : (
              datesIn(range[0], range[1]).filter((d) => inRange.some((r) => r.entry.date === d)).map((d) => (
                <div key={d} className="ledger-draw">
                  <h3 className="ledger-draw__head"><span>{formatDrawDate(d, "short")}</span><b className={totals(inRange.filter((r) => r.entry.date === d)).net >= 0 ? "is-up" : "is-down"}>{formatRupees(totals(inRange.filter((r) => r.entry.date === d)).net)}</b></h3>
                  <ul className="ledger-list">{inRange.filter((r) => r.entry.date === d).map((r) => <EntryRow key={r.entry.id} r={r} drawName={drawName(r.entry.drawDef)} />)}</ul>
                </div>
              ))
            )}
            <Exporter rows={inRange} period={period} range={range} drawName={drawName} />
          </>
        ) : (
          <EmptyBlock title="No tickets on these dates">Add the tickets you bought below and they appear here.</EmptyBlock>
        )}
        {period === "day" && inRange.length ? <p className="card__meta">Deleted automatically on {formatDrawDate(deleteOn({ date: selected }), "short")}.</p> : null}
      </section>

      {error ? <ErrorBlock error={error} /> : null}
      <AddTickets defs={defs} today={today} counters={counters} />
      <PrizeTableCard results={tierSource} prizes={prizes} />
    </div>
  );
}
