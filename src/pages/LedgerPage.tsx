import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import { useDefinitions } from "../api/queries";
import type { DrawDefinition } from "../api/types";
import { isRelease1Draw } from "../app/release";
import { PageHead } from "../components/PageHead";
import { EmptyBlock, ErrorBlock } from "../components/StatusBlocks";
import {
  IconCamera, IconChevronLeft, IconChevronRight, IconClose, IconCrown, IconHourglass, IconLock, IconPlus, IconStore, IconTrash
} from "../components/icons";
import { addDays, formatDateTime, formatDrawDate, todayIn } from "../domain/time";
import {
  byCounter, COUNTER_NAME_MAX, datesIn, dayMarker, DEFAULT_PRICE, deleteOn, DISPUTE_REASONS, drawIdOf, formatRupees, isLocked, KEEP_DAYS,
  LOCK_HOURS, lockAt, MAX_SET, outcome, parseEntry, periodRange, PRIZES, readTicketQr, ticketLabel, toCsv, totals,
  type DisputeReason, type EntryInput, type EntryOutcome, type LedgerEntry, type Period
} from "../ledger/domain";
import { readQr, readQrFromFile } from "../ledger/qrScan";
import { ledgerStore, useLedgerEntries } from "../ledger/store";
import { useLedgerResults } from "../ledger/useLedgerResults";
import { DashboardTabs } from "../premium/components/DashboardTabs";
import { DemoNotice } from "../premium/components/DemoNotice";
import { useNow } from "../hooks/useNow";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = (name: string) => name.replace(/^Nagaland /, "");
const PIE = ["#2fd3e8", "#e8b64a", "#7c8cff", "#3ecf8e", "#ff7a6b", "#c77dff", "#9aa7bd"];

function monthLabel(ym: string): string {
  return new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

/* ---------- QR scanner ---------- */

function QrScanner({ onText, onClose }: { onText: (t: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let timer = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stop || !video.current) return;
          const t = await readQr(video.current).catch(() => null);
          if (t && !stop) return onText(t);
          timer = window.setTimeout(() => void tick(), 300);
        };
        void tick();
      } catch {
        setErr("The camera is not available here. Use “Scan from photo” instead.");
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onText]);
  return (
    <div className="ledger-scan" data-testid="ledger-scanner">
      {err ? <p className="field__error" role="alert">{err}</p> : <video ref={video} muted playsInline aria-label="Camera view: point it at the QR code on the ticket" />}
      <button type="button" className="btn btn--ghost" onClick={onClose}><IconClose aria-hidden="true" /> Close camera</button>
    </div>
  );
}

/* ---------- Add / edit tickets ---------- */

function emptyInput(today: string, defs: DrawDefinition[]): EntryInput {
  return { date: today, drawDef: defs[defs.length - 1]?.id ?? "", series: "", number: "", count: "1", price: String(DEFAULT_PRICE), counter: "" };
}

function TicketForm({ defs, today, counters, editing, onDone }: {
  defs: DrawDefinition[]; today: string; counters: string[]; editing: LedgerEntry | null; onDone: () => void;
}) {
  const id = useId();
  const [v, setV] = useState<EntryInput>(() =>
    editing
      ? { date: editing.date, drawDef: editing.drawDef, series: editing.series, number: editing.number, count: String(editing.count), price: String(editing.price), counter: editing.counter }
      : emptyInput(today, defs)
  );
  const drawDef = v.drawDef || (defs[defs.length - 1]?.id ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [qrText, setQrText] = useState<string | null>(null);
  const set = (k: keyof EntryInput) => (val: string) => setV((o) => ({ ...o, [k]: val }));

  function applyQr(text: string) {
    setScanning(false);
    setQrText(text);
    const got = readTicketQr(text, defs);
    setV((o) => ({ ...o, ...got }));
    setMsg(
      Object.keys(got).length
        ? { ok: true, text: "Ticket read. Check the details, change anything that is wrong, then save." }
        : { ok: false, text: "The QR code was read but no ticket details were found in it. Fill in the form by hand." }
    );
  }

  async function fromPhoto(f: File | undefined) {
    if (!f) return;
    setMsg({ ok: true, text: "Reading the photo…" });
    const t = await readQrFromFile(f).catch(() => null);
    if (t) applyQr(t);
    else setMsg({ ok: false, text: "No QR code found in that photo. Try a closer, sharper photo of the code." });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseEntry({ ...v, drawDef });
    if (typeof parsed === "string") return setMsg({ ok: false, text: parsed });
    if (parsed.date < addDays(today, -KEEP_DAYS + 1)) return setMsg({ ok: false, text: `The ledger keeps ${KEEP_DAYS} days. Choose a draw date within that.` });
    if (isLocked(parsed, defs, Date.now())) return setMsg({ ok: false, text: `That draw was more than ${LOCK_HOURS} hours ago, so it is locked and can't be added or changed.` });
    const now = new Date().toISOString();
    if (editing) {
      ledgerStore().update(editing.id, { ...parsed, editedAt: now });
      onDone();
      return;
    }
    ledgerStore().add({ ...parsed, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, addedAt: now, source: qrText ? "scan" : "manual" });
    setMsg({ ok: true, text: `Added ${parsed.count} × ${parsed.series} ${parsed.number} for ${formatDrawDate(parsed.date, "short")}.` });
    setV((o) => ({ ...o, series: "", number: "", count: "1" }));
    setQrText(null);
  }

  return (
    <form className="card ledger-form" onSubmit={onSubmit} noValidate data-testid="ledger-form" id="ledger-form">
      <h2 className="ledger-h2">{editing ? `Edit ${ticketLabel(editing)}` : "Add tickets"}</h2>
      {!editing ? (
        <div className="ledger-scanbar">
          <button type="button" className="btn btn--primary" onClick={() => setScanning((s) => !s)} aria-expanded={scanning}>
            <IconCamera aria-hidden="true" /> Scan ticket QR
          </button>
          <label className="btn">
            Scan from photo
            <input type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={(e) => { void fromPhoto(e.target.files?.[0]); e.target.value = ""; }} data-testid="ledger-photo" />
          </label>
        </div>
      ) : null}
      {scanning ? <QrScanner onText={applyQr} onClose={() => setScanning(false)} /> : null}
      {qrText ? <p className="card__meta ledger-qrraw">From the QR code: <code>{qrText.slice(0, 160)}</code></p> : null}
      <div className="ledger-grid">
        <label className="ledger-field"><span>Draw date</span>
          <input type="date" value={v.date} max={addDays(today, 7)} onChange={(e) => set("date")(e.target.value)} />
        </label>
        <label className="ledger-field"><span>Series</span>
          <input value={v.series} placeholder="67Z" maxLength={4} autoComplete="off" onChange={(e) => set("series")(e.target.value.toUpperCase())} data-testid="ledger-series" />
        </label>
        <label className="ledger-field"><span>Ticket number</span>
          <input value={v.number} placeholder="12345" inputMode="numeric" maxLength={5} autoComplete="off" onChange={(e) => set("number")(e.target.value.replace(/\D/g, ""))} data-testid="ledger-number" />
        </label>
        <label className="ledger-field"><span>Number of tickets</span>
          <input value={v.count} inputMode="numeric" maxLength={4} onChange={(e) => set("count")(e.target.value.replace(/\D/g, ""))} data-testid="ledger-count" />
        </label>
        <label className="ledger-field"><span>Price per ticket (₹)</span>
          <input value={v.price} inputMode="decimal" onChange={(e) => set("price")(e.target.value.replace(/[^\d.]/g, ""))} data-testid="ledger-price" />
        </label>
        <label className="ledger-field"><span>Ticket counter (shop)</span>
          <input value={v.counter} list={`${id}-c`} maxLength={COUNTER_NAME_MAX} placeholder="Shop name" autoComplete="off" onChange={(e) => set("counter")(e.target.value)} data-testid="ledger-counter" />
          <datalist id={`${id}-c`}>{counters.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
      </div>
      <fieldset className="ledger-fieldset">
        <legend className="hud-label">Draw time</legend>
        <div className="chips">
          {defs.map((d) => (
            <button type="button" key={d.id} className="chip" aria-pressed={drawDef === d.id} onClick={() => set("drawDef")(d.id)}>{short(d.name)}</button>
          ))}
        </div>
      </fieldset>
      <p className="card__meta">
        Number of tickets is how many tickets you have with this same number (up to {MAX_SET}). You can change an entry for {LOCK_HOURS} hours after its draw; then it is locked. Everything stays on this phone and is deleted {KEEP_DAYS} days after the draw.
      </p>
      <div className="ledger-actions">
        <button type="submit" className="btn btn--primary">{editing ? "Save changes" : <><IconPlus aria-hidden="true" /> Add to ledger</>}</button>
        {editing ? <button type="button" className="btn btn--ghost" onClick={onDone}>Cancel</button> : null}
      </div>
      {msg ? <p className={msg.ok ? "alerts__status" : "field__error"} role={msg.ok ? "status" : "alert"}>{msg.text}</p> : null}
    </form>
  );
}

/* ---------- Calendar ---------- */

function Calendar({ month, setMonth, selected, onSelect, markers, today }: {
  month: string; setMonth: (m: string) => void; selected: string; onSelect: (d: string) => void; markers: Map<string, "profit" | "loss">; today: string;
}) {
  const first = `${month}-01`;
  const [, last] = periodRange("month", first);
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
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
        {datesIn(first, last).map((d) => {
          const m = markers.get(d);
          return (
            <button
              key={d} type="button" role="gridcell"
              className={`ledger-cal__day${m === "profit" ? " is-up" : m === "loss" ? " is-down" : ""}${d === selected ? " is-sel" : ""}${d === today ? " is-today" : ""}`}
              aria-pressed={d === selected}
              aria-label={`${formatDrawDate(d, "long")}${m ? `, ${m}` : ""}`}
              onClick={() => onSelect(d)}
            >
              <span>{Number(d.slice(8))}</span>
              {m ? <i aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <p className="card__meta ledger-cal__key"><span className="k is-up" /> profit <span className="k is-down" /> loss · no dot: nothing logged</p>
    </section>
  );
}

/* ---------- Report pieces ---------- */

function Summary({ rows, label }: { rows: EntryOutcome[]; label: string }) {
  const t = totals(rows);
  return (
    <div className="ledger-sum" data-testid="ledger-summary">
      <div><span>Spent</span><b>{formatRupees(t.spent)}</b></div>
      <div><span>Won</span><b className="is-gold">{formatRupees(t.won)}</b></div>
      <div><span>{t.net > 0 ? "Profit" : "Loss"}</span><b className={t.net > 0 ? "is-up" : "is-down"} data-testid="ledger-net">{formatRupees(t.net)}</b></div>
      <div><span>Winning tickets</span><b>{t.winningTickets} / {t.tickets}</b></div>
      <p className="card__meta">
        {label}.{t.waiting ? ` ${t.waiting} entr${t.waiting === 1 ? "y is" : "ies are"} waiting for a result and counted as spent.` : ""}
        {t.provisional ? " Includes provisional results that can still change." : ""}
      </p>
    </div>
  );
}

function DisputeForm({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }) {
  const [reason, setReason] = useState<DisputeReason>("not-counted");
  const [note, setNote] = useState("");
  return (
    <form className="ledger-dispute" onSubmit={(e) => { e.preventDefault(); ledgerStore().update(entry.id, { dispute: { reason, note: note.trim().slice(0, 200), at: new Date().toISOString() } }); onClose(); }}>
      <label className="ledger-field"><span>What is wrong?</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as DisputeReason)}>
          {DISPUTE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>
      <label className="ledger-field"><span>Note (optional)</span>
        <input value={note} maxLength={200} placeholder="e.g. my ticket matches the 3rd prize 4512" onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="ledger-actions">
        <button type="submit" className="btn btn--primary">Mark as dispute</button>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

function EntryRow({ r, drawName, locked, lockTime, tz, onEdit }: {
  r: EntryOutcome; drawName: string; locked: boolean; lockTime: number; tz: string; onEdit: (e: LedgerEntry) => void;
}) {
  const e = r.entry;
  const [disputing, setDisputing] = useState(false);
  const drawLink = `/draws/${encodeURIComponent(drawIdOf(e))}?hl=${e.number.slice(-4)}`;
  const reason = DISPUTE_REASONS.find((d) => d.id === e.dispute?.reason)?.label;
  return (
    <li className={`ledger-entry is-${r.status}`} data-testid="ledger-entry" data-status={r.status}>
      <div className="ledger-entry__main">
        <span className="ledger-entry__tickets">{ticketLabel(e)}{e.count > 1 ? <small> × {e.count}</small> : null}</span>
        <span className="ledger-entry__meta">
          {drawName} · {e.count} × {formatRupees(e.price)} = {formatRupees(r.cost)}
          {e.counter ? <> · <IconStore className="inline-icon" aria-hidden="true" /> {e.counter}</> : null}
        </span>
        {r.status === "waiting" ? (
          <span className="ledger-entry__state"><IconHourglass className="inline-icon" aria-hidden="true" /> Waiting for the result</span>
        ) : r.status === "won" ? (
          <ul className="ledger-wins">
            {r.wins.map((w) => (
              <li key={w.tierId}>
                <Link to={drawLink} className="ledger-win" data-testid="ledger-win">
                  <IconCrown className="inline-icon" aria-hidden="true" /> {w.tierLabel} · {w.tickets} × {formatRupees(w.each)} = <b>{formatRupees(w.amount)}</b>
                </Link>
              </li>
            ))}
            {r.provisional ? <li className="ledger-wins__note">Provisional result: can still change.</li> : null}
          </ul>
        ) : (
          <span className="ledger-entry__state">No win · <Link to={drawLink}>see result</Link></span>
        )}
        {e.dispute ? (
          <p className="ledger-flag" data-testid="ledger-dispute">
            Dispute: {reason}{e.dispute.note ? ` — ${e.dispute.note}` : ""}
            {!locked ? <button type="button" className="linklike" onClick={() => ledgerStore().update(e.id, { dispute: undefined })}>Withdraw</button> : null}
          </p>
        ) : null}
        {disputing ? <DisputeForm entry={e} onClose={() => setDisputing(false)} /> : null}
        <span className="ledger-entry__lock">
          {locked ? <><IconLock className="inline-icon" aria-hidden="true" /> Locked: export only</> : <>Can be changed until {formatDateTime(new Date(lockTime).toISOString(), tz)}</>}
        </span>
      </div>
      <div className="ledger-entry__side">
        <b className={r.net > 0 ? "is-up" : "is-down"}>{formatRupees(r.net)}</b>
        {!locked ? (
          <div className="ledger-entry__tools">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onEdit(e)}>Edit</button>
            {!e.dispute && !disputing ? <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDisputing(true)}>Dispute</button> : null}
            <button type="button" className="btn btn--ghost btn--sm" aria-label={`Remove ${ticketLabel(e)}`} onClick={() => ledgerStore().remove(e.id)}><IconTrash /></button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function PlChart({ dates, rows }: { dates: string[]; rows: EntryOutcome[] }) {
  const per = dates.map((d) => ({ d, net: totals(rows.filter((r) => r.entry.date === d)).net, any: rows.some((r) => r.entry.date === d) }));
  const max = Math.max(1, ...per.map((p) => Math.abs(p.net)));
  return (
    <figure className="ledger-chart" aria-label="Profit and loss by day">
      <figcaption className="hud-label">Profit / loss by day</figcaption>
      <div className="ledger-pl">
        {per.map((p) => (
          <div key={p.d} className="ledger-pl__col" title={p.any ? `${formatDrawDate(p.d, "short")}: ${formatRupees(p.net)}` : formatDrawDate(p.d, "short")}>
            <span className="ledger-pl__up">{p.net > 0 ? <i style={{ height: `${(p.net / max) * 100}%` }} /> : null}</span>
            <span className="ledger-pl__down">{p.net < 0 ? <i style={{ height: `${(-p.net / max) * 100}%` }} /> : null}</span>
            <small>{Number(p.d.slice(8))}</small>
          </div>
        ))}
      </div>
    </figure>
  );
}

function ShopPie({ rows }: { rows: EntryOutcome[] }) {
  const list = byCounter(rows);
  if (!list.length) return null;
  const total = list.reduce((s, c) => s + c.spent, 0) || 1;
  const ends = list.reduce<number[]>((acc, c) => [...acc, (acc.at(-1) ?? 0) + (c.spent / total) * 360], []);
  const stops = list.map((_, i) => `${PIE[i % PIE.length]} ${i ? ends[i - 1] : 0}deg ${ends[i]}deg`);
  return (
    <figure className="ledger-chart" aria-label="Spending and profit or loss by shop">
      <figcaption className="hud-label">By shop</figcaption>
      <div className="ledger-pie">
        <div className="ledger-pie__disc" style={{ background: `conic-gradient(${stops.join(", ")})` }} aria-hidden="true" />
        <ul className="ledger-pie__key">
          {list.map((c, i) => (
            <li key={c.counter}>
              <i style={{ background: PIE[i % PIE.length] }} aria-hidden="true" />
              <span className="ledger-pie__name">{c.counter} <small>{Math.round((c.spent / total) * 100)}% · {c.tickets} tickets</small></span>
              <b className={c.net > 0 ? "is-up" : "is-down"}>{formatRupees(c.net)}</b>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

function DrawBreakdown({ rows, defs }: { rows: EntryOutcome[]; defs: DrawDefinition[] }) {
  const list = defs.map((d) => ({ d, t: totals(rows.filter((r) => r.entry.drawDef === d.id)) })).filter((x) => x.t.tickets);
  if (!list.length) return null;
  return (
    <figure className="ledger-chart" aria-label="Profit or loss by draw">
      <figcaption className="hud-label">By draw</figcaption>
      <table className="ledger-table">
        <thead><tr><th scope="col">Draw</th><th scope="col">Tickets</th><th scope="col">Spent</th><th scope="col">Won</th><th scope="col">P/L</th></tr></thead>
        <tbody>
          {list.map(({ d, t }) => (
            <tr key={d.id}><th scope="row">{short(d.name)}</th><td>{t.tickets}</td><td>{formatRupees(t.spent)}</td><td>{formatRupees(t.won)}</td><td className={t.net > 0 ? "is-up" : "is-down"}>{formatRupees(t.net)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function PrizeList() {
  return (
    <details className="card ledger-prizes">
      <summary className="ledger-h2">Prize amounts</summary>
      <table className="ledger-table">
        <thead><tr><th scope="col">Prize</th><th scope="col">Per ticket</th><th scope="col">How it matches</th></tr></thead>
        <tbody>{PRIZES.map((p) => <tr key={p.id}><th scope="row">{p.label}</th><td>{formatRupees(p.amount)}</td><td>{p.rule}</td></tr>)}</tbody>
      </table>
      <p className="card__meta">
        If a set's number is the 1st-prize number with the same series, one ticket wins the 1st prize and the rest of the set win the consolation prize. 2nd to 5th prizes are paid for every ticket of the set. Each set counts once, at its highest prize.
      </p>
    </details>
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

/* ---------- Page ---------- */

export function LedgerPage() {
  const { clock, mode } = useApiRuntime();
  const nowDate = useNow(60_000);
  const now = (clock ? clock() : nowDate).getTime();
  const defsQ = useDefinitions();
  const defs = useMemo(() => (defsQ.data?.data ?? []).filter((d) => isRelease1Draw(d.id)), [defsQ.data]);
  const tz = defs[0]?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, new Date(now));
  const entries = useLedgerEntries();
  const { results, error } = useLedgerResults(entries);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>("day");
  const [editing, setEditing] = useState<LedgerEntry | null>(null);

  useEffect(() => { ledgerStore().purge(today); }, [today]);

  const drawName = (id: string) => short(defs.find((d) => d.id === id)?.name ?? id);
  const all = useMemo(() => entries.map((e) => outcome(e, results.get(drawIdOf(e)))), [entries, results]);
  const markers = useMemo(() => {
    const byDay = new Map<string, EntryOutcome[]>();
    for (const r of all) byDay.set(r.entry.date, [...(byDay.get(r.entry.date) ?? []), r]);
    return new Map([...byDay].map(([d, rows]) => [d, dayMarker(rows) as "profit" | "loss"]));
  }, [all]);
  const range = periodRange(period, selected);
  const inRange = all
    .filter((r) => r.entry.date >= range[0] && r.entry.date <= range[1])
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.entry.drawDef.localeCompare(b.entry.drawDef));
  const counters = [...new Set(entries.map((e) => e.counter).filter(Boolean))];
  const label = period === "day" ? formatDrawDate(selected, "long") : `${formatDrawDate(range[0], "short")} to ${formatDrawDate(range[1], "short")}`;
  const allTotals = totals(all);
  const row = (r: EntryOutcome) => (
    <EntryRow
      key={r.entry.id} r={r} drawName={drawName(r.entry.drawDef)} tz={tz}
      locked={isLocked(r.entry, defs, now)} lockTime={lockAt(r.entry, defs)}
      onEdit={(e) => { setEditing(e); requestAnimationFrame(() => document.getElementById("ledger-form")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}
    />
  );

  return (
    <div className="premium-page">
      <DemoNotice />
      <DashboardTabs side="customer" />
      <PageHead
        eyebrow="Premium · Customer"
        title="My ledger"
        lede={`Scan or add the tickets you bought. They are checked against each result as it comes in, and your profit or loss is worked out per draw, shop, ticket and day. Kept on this phone only for ${KEEP_DAYS} days.`}
      />
      {mode === "mock" ? <p className="card__meta ledger-demo">Results here are synthetic demo data, so wins shown are not real.</p> : null}

      {all.length ? (
        <div className="card ledger-all" data-testid="ledger-all">
          <span className="hud-label">All draws · last {KEEP_DAYS} days</span>
          <b className={allTotals.net > 0 ? "is-up" : "is-down"}>{formatRupees(allTotals.net)}</b>
          <small>Spent {formatRupees(allTotals.spent)} · won {formatRupees(allTotals.won)} · {allTotals.tickets} tickets</small>
        </div>
      ) : null}

      <Calendar month={month} setMonth={setMonth} selected={selected} onSelect={(d) => { setSelected(d); setPeriod("day"); }} markers={markers} today={today} />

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
            <DrawBreakdown rows={inRange} defs={defs} />
            <ShopPie rows={inRange} />
            {period === "day"
              ? defs.map((d) => {
                  const g = inRange.filter((r) => r.entry.drawDef === d.id);
                  if (!g.length) return null;
                  const t = totals(g);
                  return (
                    <div key={d.id} className="ledger-draw">
                      <h3 className="ledger-draw__head"><span>{short(d.name)}</span><b className={t.net > 0 ? "is-up" : "is-down"}>End of draw: {formatRupees(t.net)}</b></h3>
                      <ul className="ledger-list">{g.map(row)}</ul>
                    </div>
                  );
                })
              : datesIn(range[0], range[1]).map((d) => {
                  const g = inRange.filter((r) => r.entry.date === d);
                  if (!g.length) return null;
                  const t = totals(g);
                  return (
                    <div key={d} className="ledger-draw">
                      <h3 className="ledger-draw__head"><span>{formatDrawDate(d, "short")}</span><b className={t.net > 0 ? "is-up" : "is-down"}>{formatRupees(t.net)}</b></h3>
                      <ul className="ledger-list">{g.map(row)}</ul>
                    </div>
                  );
                })}
            <Exporter rows={inRange} period={period} range={range} drawName={drawName} />
          </>
        ) : (
          <EmptyBlock title="No tickets on these dates">Scan or add the tickets you bought below and they appear here.</EmptyBlock>
        )}
        {period === "day" && inRange.length ? <p className="card__meta">Deleted automatically on {formatDrawDate(deleteOn({ date: selected }), "short")}.</p> : null}
      </section>

      {error ? <ErrorBlock error={error} /> : null}
      <TicketForm key={editing?.id ?? "new"} defs={defs} today={today} counters={counters} editing={editing} onDone={() => setEditing(null)} />
      <PrizeList />
    </div>
  );
}
