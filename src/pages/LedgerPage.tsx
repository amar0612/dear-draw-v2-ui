import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import { useDefinitions } from "../api/queries";
import type { DrawDefinition } from "../api/types";
import { isRelease1Draw } from "../app/release";
import { ErrorBlock } from "../components/StatusBlocks";
import {
  IconCamera, IconChevronLeft, IconChevronRight, IconClose, IconCrown, IconHistory, IconHourglass, IconLedger, IconLock, IconPlus, IconPulse,
  IconTrash
} from "../components/icons";
import { addDays, formatDateTime, formatDrawDate, todayIn } from "../domain/time";
import {
  byCounter, COUNTER_NAME_MAX, datesIn, dayMarker, DEFAULT_PRICE, deleteOn, DISPUTE_REASONS, drawIdOf, formatRupees, isLocked, KEEP_DAYS,
  LOCK_HOURS, lastPriceAt, lockAt, matchSet, nextDraw, unclaimedWins, CLAIM_REMINDER_HOURS, MAX_SET, outcome, parseEntry, periodRange, PRIZES, readTicketQr, round2, seriesLabel, seriesOf, ticketLabel, toCsv, totals,
  type DisputeReason, type EntryInput, type EntryOutcome, type LedgerEntry, type Period
} from "../ledger/domain";
import { readQr, readQrFromFile } from "../ledger/qrScan";
import { ledgerStore, useLedgerEntries } from "../ledger/store";
import { useLedgerResults } from "../ledger/useLedgerResults";
import { CustomerShell, CxSheet } from "../premium/customer/CustomerShell";
import { SAMPLE_PREFIX, sampleEntries } from "../ledger/sample";
import { useNow } from "../hooks/useNow";
import { useT } from "../i18n";
import type { Result } from "../api/types";
import { limitStatus, parseLimit, settingsStore, useLedgerSettings, type LedgerSettings, type LimitStatus } from "../ledger/settings";
import { notifySupport, useWinAlerts } from "../ledger/winAlerts";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = (name: string) => name.replace(/^Nagaland /, "");
const timeTag = (name: string) => (/(\d{1,2})\s*PM/i.exec(name)?.[1] ?? "?") + "PM";
const signed = (n: number) => (n > 0 ? `+${formatRupees(n)}` : formatRupees(n));
const tone = (n: number) => (n > 0 ? "lx-up" : n < 0 ? "lx-down" : "");

function monthLabel(ym: string): string {
  return new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

/* ---------- QR scanner ---------- */

/** Whether this page may open the live camera (an embedding frame can forbid it). */
function liveCameraAllowed(): boolean {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  const pp = (document as unknown as { permissionsPolicy?: { allowsFeature(f: string): boolean }; featurePolicy?: { allowsFeature(f: string): boolean } });
  const policy = pp.permissionsPolicy ?? pp.featurePolicy;
  return policy ? policy.allowsFeature("camera") : true;
}

function QrScanner({ onText, onClose, photoLabel }: { onText: (t: string) => void; onClose: () => void; photoLabel: ReactNode }) {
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
        setErr("The live camera is not available here. Take a photo of the ticket's QR code instead.");
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onText]);
  return (
    <div className="lx-scan" data-testid="ledger-scanner">
      {err ? <><p className="lx-msg lx-msg--bad" role="alert">{err}</p>{photoLabel}</> : <video ref={video} muted playsInline aria-label="Camera view: point it at the QR code on the ticket" />}
      <button type="button" className="lx-btn" onClick={onClose}><IconClose aria-hidden="true" /> Close camera</button>
    </div>
  );
}

/* ---------- Add / edit tickets ---------- */

function emptyInput(today: string, defs: DrawDefinition[]): EntryInput {
  return { date: today, drawDef: defs[defs.length - 1]?.id ?? "", series: "", number: "", count: "1", price: String(DEFAULT_PRICE), counter: "" };
}

const QUICK_COUNTS = [1, 5, 10, 25, 50];

const spentOn = (entries: LedgerEntry[], match: (e: LedgerEntry) => boolean) => round2(entries.filter(match).reduce((s, e) => s + e.count * e.price, 0));

/** A gentle note when an addition takes spending past a limit the person set. */
function limitNote(entries: LedgerEntry[], date: string, settings: LedgerSettings): string {
  const notes: string[] = [];
  const day = limitStatus(settings.daily, spentOn(entries, (e) => e.date === date));
  const month = limitStatus(settings.monthly, spentOn(entries, (e) => e.date.slice(0, 7) === date.slice(0, 7)));
  if (day?.over) notes.push(`${formatRupees(-day.left)} over your daily limit`);
  if (month?.over) notes.push(`${formatRupees(-month.left)} over your monthly limit`);
  return notes.length ? ` You are now ${notes.join(" and ")}.` : "";
}

function TicketForm({ defs, today, counters, editing, onDone, startScan, entries }: {
  defs: DrawDefinition[]; today: string; counters: string[]; editing: LedgerEntry | null; onDone: () => void; startScan: number; entries: LedgerEntry[];
}) {
  const settings = useLedgerSettings();
  const t = useT();
  const id = useId();
  const [v, setV] = useState<EntryInput>(() =>
    editing
      ? { date: editing.date, drawDef: editing.drawDef, series: editing.series, number: editing.number, count: String(editing.count), price: String(editing.price), counter: editing.counter }
      : emptyInput(today, defs)
  );
  const drawDef = v.drawDef || (defs[defs.length - 1]?.id ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string; next?: boolean } | null>(null);
  const [scanning, setScanning] = useState(startScan > 0 && liveCameraAllowed());
  const photo = useRef<HTMLInputElement>(null);
  const takePhoto = () => photo.current?.click();
  const [qrText, setQrText] = useState<string | null>(null);
  const [priceTouched, setPriceTouched] = useState(!!editing);
  const [priceFromShop, setPriceFromShop] = useState(false);
  const set = (k: keyof EntryInput) => (val: string) => setV((o) => ({ ...o, [k]: val }));
  function setCounter(val: string) {
    const last = priceTouched ? null : lastPriceAt(entries, val);
    setV((o) => ({ ...o, counter: val, ...(last !== null ? { price: String(last) } : {}) }));
    if (!priceTouched) setPriceFromShop(last !== null);
  }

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
      const others = editing.serieses?.filter((x) => x !== editing.series) ?? [];
      ledgerStore().update(editing.id, { ...parsed, serieses: others.length ? [parsed.series, ...others.filter((x) => x !== parsed.series)] : undefined, editedAt: now });
      onDone();
      return;
    }
    const scanned = !!qrText;
    const set = matchSet(entries, parsed);
    if (set === "duplicate") {
      return setMsg({ ok: false, text: `${parsed.series} ${parsed.number} for this draw is already in your ledger, so it was not added again.`, next: scanned });
    }
    let text: string;
    if (set && parsed.count === 1 && !isLocked(set, defs, Date.now())) {
      // A single ticket with the same number joins its set: one row per set.
      const serieses = [...seriesOf(set), parsed.series];
      ledgerStore().update(set.id, { serieses, count: set.count + 1, editedAt: now });
      text = `Added to your set: ${parsed.number} × ${set.count + 1} (${seriesLabel({ series: set.series, serieses })}).`;
    } else {
      ledgerStore().add({ ...parsed, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, addedAt: now, source: scanned ? "scan" : "manual" });
      text = `Added ${parsed.count} × ${parsed.series} ${parsed.number} for ${formatDrawDate(parsed.date, "short")}.`;
    }
    const after = [...entries, { ...parsed, id: "new", addedAt: now }];
    setMsg({ ok: true, text: text + limitNote(after, parsed.date, settings), next: true });
    setV((o) => ({ ...o, series: "", number: "", count: "1" }));
    setQrText(null);
  }

  return (
    <form className="lx-form" onSubmit={onSubmit} noValidate data-testid="ledger-form" id="ledger-form">
      {!editing ? (
        <div className="lx-scanbar">
          <button type="button" className="lx-btn lx-btn--primary" onClick={() => (liveCameraAllowed() ? setScanning((s) => !s) : takePhoto())} aria-expanded={scanning}>
            <IconCamera aria-hidden="true" /> {t("form.scan")}
          </button>
          <label className="lx-btn">
            {t("form.gallery")}
            <input type="file" accept="image/*" className="visually-hidden" onChange={(e) => { void fromPhoto(e.target.files?.[0]); e.target.value = ""; }} data-testid="ledger-photo" />
          </label>
          <input ref={photo} type="file" accept="image/*" capture="environment" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void fromPhoto(e.target.files?.[0]); e.target.value = ""; }} data-testid="ledger-camera-photo" />
        </div>
      ) : null}
      {scanning ? (
        <QrScanner
          onText={applyQr} onClose={() => setScanning(false)}
          photoLabel={<button type="button" className="lx-btn lx-btn--primary" onClick={() => { setScanning(false); takePhoto(); }}><IconCamera aria-hidden="true" /> Take a photo</button>}
        />
      ) : null}
      {startScan > 0 && !editing && !scanning && !qrText && !liveCameraAllowed() ? (
        <p className="lx-note">{t("form.takePhotoHint")}</p>
      ) : null}
      {qrText ? <p className="lx-qrraw ledger-qrraw">From the QR code: <code>{qrText.slice(0, 160)}</code></p> : null}
      <div className="lx-form__grid">
        <label className="lx-field"><span>{t("form.date")}</span>
          <input type="date" value={v.date} max={addDays(today, 7)} onChange={(e) => set("date")(e.target.value)} />
        </label>
        <label className="lx-field"><span>{t("form.series")}</span>
          <input value={v.series} placeholder="67Z" maxLength={4} autoComplete="off" onChange={(e) => set("series")(e.target.value.toUpperCase())} data-testid="ledger-series" />
        </label>
        <label className="lx-field"><span>{t("form.number")}</span>
          <input value={v.number} placeholder="12345" inputMode="numeric" maxLength={5} autoComplete="off" onChange={(e) => set("number")(e.target.value.replace(/\D/g, ""))} data-testid="ledger-number" />
        </label>
        <div className="lx-field lx-field--full"><label htmlFor={`${id}-n`}>{t("form.count")}</label>
          <input id={`${id}-n`} value={v.count} inputMode="numeric" maxLength={4} onChange={(e) => set("count")(e.target.value.replace(/\D/g, ""))} data-testid="ledger-count" />
          <div className="lx-quick" role="group" aria-label={t("form.quick")}>
            {QUICK_COUNTS.map((n) => (
              <button type="button" key={n} aria-pressed={v.count === String(n)} onClick={() => set("count")(String(n))}>{n === 1 ? t("form.single") : t("form.setOf", { n })}</button>
            ))}
          </div>
        </div>
        <label className="lx-field"><span>{t("form.price")}</span>
          <input value={v.price} inputMode="decimal" onChange={(e) => { setPriceTouched(true); setPriceFromShop(false); set("price")(e.target.value.replace(/[^\d.]/g, "")); }} data-testid="ledger-price" />
          {priceFromShop ? <small className="lx-hint" data-testid="ledger-price-hint">{t("form.lastPrice")}</small> : null}
        </label>
        <label className="lx-field"><span>{t("form.shop")}</span>
          <input value={v.counter} list={`${id}-c`} maxLength={COUNTER_NAME_MAX} placeholder={t("form.shopPlaceholder")} autoComplete="off" onChange={(e) => setCounter(e.target.value)} data-testid="ledger-counter" />
          <datalist id={`${id}-c`}>{counters.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
      </div>
      <fieldset className="lx-draws">
        <legend>{t("form.drawTime")}</legend>
        {defs.map((d) => (
          <button type="button" key={d.id} aria-pressed={drawDef === d.id} onClick={() => set("drawDef")(d.id)}>{short(d.name)}</button>
        ))}
      </fieldset>
      <p className="lx-note">
        Number of tickets is how many tickets you have with this same number (up to {MAX_SET}). Scan single tickets one by one: tickets with the same number join one set. Entries can be changed for {LOCK_HOURS} hours after the draw, then they lock. Kept on this phone only, deleted {KEEP_DAYS} days after the draw.
      </p>
      <div className="lx-export">
        <button type="submit" className="lx-btn lx-btn--primary">{editing ? t("form.save") : <><IconPlus aria-hidden="true" /> {t("form.add")}</>}</button>
        {editing ? <button type="button" className="lx-btn" onClick={onDone}>{t("form.cancel")}</button> : null}
      </div>
      {msg ? <p className={`lx-msg${msg.ok ? "" : " lx-msg--bad"}`} role={msg.ok ? "status" : "alert"} data-testid="ledger-msg">{msg.text}</p> : null}
      {msg?.next && !editing ? (
        <div className="lx-export">
          <button type="button" className="lx-btn lx-btn--primary" onClick={() => { setMsg(null); if (liveCameraAllowed()) setScanning(true); else takePhoto(); }}><IconCamera aria-hidden="true" /> {t("form.scanNext")}</button>
          <button type="button" className="lx-btn" onClick={onDone}>{t("form.done")}</button>
        </div>
      ) : null}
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
    <section className="lx-card lx-cal" aria-label="Calendar">
      <div className="lx-cal__head">
        <button type="button" className="lx-btn lx-btn--icon" aria-label="Previous month" onClick={() => shift(-1)}><IconChevronLeft /></button>
        <h2>{monthLabel(month)}</h2>
        <button type="button" className="lx-btn lx-btn--icon" aria-label="Next month" onClick={() => shift(1)}><IconChevronRight /></button>
      </div>
      <div className="lx-cal__grid" role="grid">
        {WEEKDAYS.map((w) => <span key={w} className="lx-cal__wd" role="columnheader">{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {datesIn(first, last).map((d) => {
          const m = markers.get(d);
          return (
            <button
              key={d} type="button" role="gridcell"
              className={`lx-cal__day${m === "profit" ? " is-up" : m === "loss" ? " is-down" : ""}${d === selected ? " is-sel" : ""}${d === today ? " is-today" : ""}`}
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
      <div className="lx-cal__key">
        <span><i style={{ background: "var(--lx-up)" }} /> Profit</span>
        <span><i style={{ background: "var(--lx-down)" }} /> Loss</span>
        <span>No dot: nothing logged</span>
      </div>
    </section>
  );
}

/* ---------- Charts ---------- */

/** Cumulative profit/loss across the days, as a line with a tap/hover readout. */
function TrendLine({ days, rows }: { days: string[]; rows: EntryOutcome[] }) {
  const pts = useMemo(
    () => days.reduce<{ d: string; v: number }[]>((acc, d) => [...acc, { d, v: Math.round(((acc.at(-1)?.v ?? 0) + totals(rows.filter((r) => r.entry.date === d)).net) * 100) / 100 }], []),
    [days, rows]
  );
  const [hover, setHover] = useState<number | null>(null);
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.v);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const x = (i: number) => (i / (pts.length - 1)) * 100;
  const y = (v: number) => 92 - ((v - lo) / span) * 84;
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.v)}`).join(" ");
  const at = hover ?? pts.length - 1;
  const cur = pts[at] as { d: string; v: number };
  return (
    <div>
      <p className="lx-readout" aria-live="polite">{formatDrawDate(cur.d, "short")}: running total <b className={tone(cur.v)}>{signed(cur.v)}</b></p>
      <div className="lx-trend" onPointerLeave={() => setHover(null)} role="img" aria-label={`Running profit or loss, ending at ${signed(pts[pts.length - 1]?.v ?? 0)}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="lx-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#0b7566" stopOpacity="0.22" />
              <stop offset="1" stopColor="#0b7566" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line className="lx-trend__zero" x1="0" x2="100" y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />
          <path d={`${line} L100,100 L0,100 Z`} fill="url(#lx-area)" />
          <path className="lx-trend__line" d={line} />
        </svg>
        {hover !== null ? <span className="lx-trend__cross" style={{ left: `${x(at)}%` }} /> : null}
        <span className="lx-trend__dot" style={{ left: `${x(at)}%`, top: `${y(cur.v)}%` }} />
        {pts.map((p, i) => (
          <button
            key={p.d} type="button" className="lx-trend__hit" tabIndex={-1} aria-hidden="true"
            style={{ left: `${(i / pts.length) * 100}%`, width: `${100 / pts.length}%` }}
            onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}
          />
        ))}
      </div>
    </div>
  );
}

interface Bar { key: string; label: string; value: number; detail: string }

/** Vertical profit/loss bars around a zero line; green up, red down, value on each bar. */
function PlBars({ bars, dense, label }: { bars: Bar[]; dense?: boolean; label: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const pos = Math.max(0, ...bars.map((b) => b.value));
  const neg = Math.max(0, ...bars.map((b) => -b.value));
  const total = pos + neg || 1;
  // Keep room for both sides so a small loss stays visible next to a large win.
  const upShare = pos && neg ? Math.min(0.72, Math.max(0.35, pos / total)) : pos ? 0.88 : neg ? 0.12 : 0.5;
  const sel = bars.find((b) => b.key === pick);
  const showValues = bars.length <= 8;
  return (
    <div>
      <p className="lx-readout" aria-live="polite">{sel ? <>{sel.detail}: <b className={tone(sel.value)}>{signed(sel.value)}</b></> : "Tap a bar for its amount."}</p>
      <div className={`lx-vbars${dense ? " lx-vbars--dense" : ""}`} role="list" aria-label={label}>
        {bars.map((b) => {
          const upH = b.value > 0 && pos ? (b.value / pos) * 100 : 0;
          const downH = b.value < 0 && neg ? (-b.value / neg) * 100 : 0;
          const vars = { "--up": `${upShare * 100}fr`, "--down": `${(1 - upShare) * 100}fr` } as CSSProperties;
          return (
            <button
              key={b.key} type="button" role="listitem" className="lx-vbar" style={vars} aria-pressed={pick === b.key}
              aria-label={`${b.detail}: ${signed(b.value)}`}
              onPointerEnter={() => setPick(b.key)} onFocus={() => setPick(b.key)} onClick={() => setPick(b.key)}
            >
              <span className="lx-vbar__up" style={{ "--h": `${upH}%` } as CSSProperties}>
                {upH ? <i style={{ height: `${Math.max(upH, 4)}%` }} /> : null}
                {showValues && b.value > 0 ? <em className="lx-vbar__v">{formatRupees(b.value)}</em> : null}
                {showValues && b.value < 0 ? <em className="lx-vbar__v lx-vbar__v--neg">{formatRupees(b.value)}</em> : null}
              </span>
              <span className="lx-vbar__down" style={{ "--h": `${downH}%` } as CSSProperties}>
                {downH ? <i style={{ height: `${Math.max(downH, 4)}%` }} /> : null}
              </span>
              <small>{b.label}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Spent and won per shop as paired horizontal bars, values at the bar ends. */
function ShopBars({ rows }: { rows: EntryOutcome[] }) {
  const list = byCounter(rows);
  const [pick, setPick] = useState<string | null>(null);
  if (!list.length) return <p className="lx-readout">No tickets in this period.</p>;
  const max = Math.max(1, ...list.flatMap((c) => [c.spent, c.won]));
  const sel = list.find((c) => c.counter === pick);
  return (
    <div className="lx-grid" style={{ gap: 10 }}>
      <div className="lx-legend"><span><i style={{ background: "var(--lx-amber)" }} /> Spent</span><span><i style={{ background: "var(--lx-violet)" }} /> Won</span></div>
      <p className="lx-readout" aria-live="polite">{sel ? <>{sel.counter}: {sel.tickets} tickets, profit/loss <b className={tone(sel.net)}>{signed(sel.net)}</b></> : "Tap a shop for its profit or loss."}</p>
      <ul className="lx-hbars" aria-label="Spent and won by shop">
        {list.map((c) => (
          <li key={c.counter}>
            <button type="button" className="lx-hbar" aria-pressed={pick === c.counter} onPointerEnter={() => setPick(c.counter)} onFocus={() => setPick(c.counter)} onClick={() => setPick(c.counter)}>
              <span className="lx-hbar__name"><span>{c.counter}</span><small className={tone(c.net)}>{signed(c.net)}</small></span>
              <span className="lx-hbar__track lx-hbar__spent"><span style={{ width: `${(c.spent / max) * 100}%` }} /><em>{formatRupees(c.spent)}</em></span>
              <span className="lx-hbar__track lx-hbar__won"><span style={{ width: `${(c.won / max) * 100}%` }} /><em>{formatRupees(c.won)}</em></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Ticket panel ---------- */

type Filter = "all" | "won" | "waiting" | "lost";

function DisputeForm({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }) {
  const [reason, setReason] = useState<DisputeReason>("not-counted");
  const [note, setNote] = useState("");
  return (
    <form className="lx-dispute" onSubmit={(e) => { e.preventDefault(); ledgerStore().update(entry.id, { dispute: { reason, note: note.trim().slice(0, 200), at: new Date().toISOString() } }); onClose(); }}>
      <label><span>What is wrong?</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as DisputeReason)}>
          {DISPUTE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>
      <label><span>Note (optional)</span>
        <input value={note} maxLength={200} placeholder="e.g. my ticket matches the 3rd prize 4512" onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="lx-detail__acts">
        <button type="submit" className="lx-btn lx-btn--light">Mark as dispute</button>
        <button type="button" className="lx-btn lx-btn--round" aria-label="Cancel" onClick={onClose}><IconClose /></button>
      </div>
    </form>
  );
}

function Detail({ r, drawName, locked, lockTime, tz, onEdit }: { r: EntryOutcome; drawName: string; locked: boolean; lockTime: number; tz: string; onEdit: () => void }) {
  const e = r.entry;
  const [disputing, setDisputing] = useState(false);
  const link = `/draws/${encodeURIComponent(drawIdOf(e))}?hl=${e.number.slice(-4)}`;
  const reason = DISPUTE_REASONS.find((d) => d.id === e.dispute?.reason)?.label;
  return (
    <article className="lx-detail" aria-label={`Ticket ${ticketLabel(e)}`} data-testid="ledger-entry" data-status={r.status}>
      <div className="lx-detail__top">
        <div>
          <span className="lx-detail__lbl">Ticket · {drawName} · {formatDrawDate(e.date, "short")}</span>
          <div className="lx-detail__no">{ticketLabel(e)} <StatusPill r={r} locked={locked} /></div>
          {seriesOf(e).length > 1 ? <span className="lx-detail__lbl" data-testid="ledger-series-list">Series: {seriesOf(e).join(", ")}</span> : null}
        </div>
        <div className="lx-detail__shop"><span className="lx-detail__lbl">Shop</span><b>{e.counter || "Not recorded"}</b></div>
      </div>
      <div className="lx-tiles">
        <div className="lx-tile"><b>{e.count} × {formatRupees(e.price)}</b><small>Tickets bought</small></div>
        {r.wins.map((w) => (
          <Link key={w.tierId} to={link} className="lx-tile" data-testid="ledger-win">
            <IconCrown aria-hidden="true" />
            <b>{formatRupees(w.amount)}</b>
            <small>{w.tierLabel} · {w.tickets} × {formatRupees(w.each)}</small>
          </Link>
        ))}
        {r.status === "waiting" ? <div className="lx-tile lx-tile--ghost"><IconHourglass aria-hidden="true" /><small>Waiting for the result</small></div> : null}
        {r.status === "lost" ? <Link to={link} className="lx-tile lx-tile--ghost"><small>No win · see the result</small></Link> : null}
      </div>
      {r.provisional ? <p className="lx-detail__note">Provisional result: the prize can still change.</p> : null}
      {r.status === "won" ? (
        <div className="lx-claim" data-testid="ledger-claim">
          {e.claimedAt ? (
            <>
              <span><b>Prize collected</b> on {formatDrawDate(e.claimedAt.slice(0, 10), "short")}</span>
              <button type="button" className="lx-btn" onClick={() => ledgerStore().update(e.id, { claimedAt: undefined })}>Undo</button>
            </>
          ) : (
            <>
              <span><b>Not collected yet.</b> Collect {formatRupees(r.won)} from {e.counter || "the shop"}.</span>
              <button type="button" className="lx-btn lx-btn--light" onClick={() => ledgerStore().update(e.id, { claimedAt: new Date().toISOString() })} data-testid="ledger-claim-btn">Mark as collected</button>
            </>
          )}
        </div>
      ) : null}
      {e.dispute ? (
        <p className="lx-detail__dispute" data-testid="ledger-dispute">
          Dispute: {reason}{e.dispute.note ? ` — ${e.dispute.note}` : ""}
          {!locked ? <button type="button" onClick={() => ledgerStore().update(e.id, { dispute: undefined })}>Withdraw</button> : null}
        </p>
      ) : null}
      {disputing ? <DisputeForm entry={e} onClose={() => setDisputing(false)} /> : null}
      <div className="lx-detail__foot">
        <div className="lx-totals">
          <div><small>Cost</small><b>{formatRupees(r.cost)}</b></div>
          <div><small>Won</small><b>{formatRupees(r.won)}</b></div>
          <div><small>Profit / loss</small><b>{signed(r.net)}</b></div>
        </div>
        <div className="lx-detail__acts">
          {!locked ? (
            <>
              <button type="button" className="lx-btn lx-btn--round" aria-label={`Edit ${ticketLabel(e)}`} title="Edit" onClick={onEdit}><IconLedger /></button>
              {!e.dispute && !disputing ? <button type="button" className="lx-btn lx-btn--round" aria-label="Mark as dispute" title="Dispute" onClick={() => setDisputing(true)}><IconPulse /></button> : null}
              <button type="button" className="lx-btn lx-btn--round" aria-label={`Remove ${ticketLabel(e)}`} title="Remove" onClick={() => ledgerStore().remove(e.id)}><IconTrash /></button>
            </>
          ) : null}
          <Link to={link} className="lx-btn lx-btn--light">See result</Link>
        </div>
      </div>
      <p className="lx-detail__note">
        {locked ? <><IconLock className="inline-icon" aria-hidden="true" /> Locked: export only.</> : <>Can be changed until {formatDateTime(new Date(lockTime).toISOString(), tz)}.</>}
      </p>
    </article>
  );
}

function StatusPill({ r, locked }: { r: EntryOutcome; locked?: boolean }) {
  const p = r.status === "won" ? <span className="lx-pill lx-pill--won">Won</span> : r.status === "waiting" ? <span className="lx-pill lx-pill--wait">Waiting</span> : <span className="lx-pill lx-pill--lost">No win</span>;
  const claim = r.status === "won" ? (r.entry.claimedAt ? <span className="lx-pill lx-pill--claimed">Collected</span> : <span className="lx-pill lx-pill--claim">To collect</span>) : null;
  return <>{p}{claim}{r.entry.dispute ? <span className="lx-pill lx-pill--dispute">Dispute</span> : null}{locked ? <span className="lx-pill lx-pill--lock">Locked</span> : null}</>;
}

/* ---------- Today ---------- */

function LimitBar({ label, s }: { label: string; s: LimitStatus }) {
  const t = useT();
  return (
    <div className={`cx-limit${s.over ? " cx-limit--over" : ""}`}>
      <div className="cx-limit__row"><span>{label}</span><b>{s.over ? t("lg.over", { amount: formatRupees(-s.left) }) : t("lg.left", { amount: formatRupees(s.left) })}</b></div>
      <div className="cx-limit__bar" role="meter" aria-label={`${label} used`} aria-valuemin={0} aria-valuemax={s.limit} aria-valuenow={Math.min(s.spent, s.limit)}><i style={{ width: `${Math.round(s.used * 100)}%` }} /></div>
      <small>{t("lg.of", { spent: formatRupees(s.spent), limit: formatRupees(s.limit) })}</small>
    </div>
  );
}

function untilText(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}

function TodayCard({ defs, results, rows, entries, today, drawName, now, onOpen }: {
  defs: DrawDefinition[]; results: Map<string, Result>; rows: EntryOutcome[]; entries: LedgerEntry[]; today: string; drawName: (id: string) => string;
  now: number; onOpen: (e: LedgerEntry) => void;
}) {
  const t = useT();
  const next = nextDraw(defs, today, now);
  const toClaim = unclaimedWins(rows, defs, now);
  const toClaimTotal = toClaim.reduce((s, r) => s + r.won, 0);
  const settings = useLedgerSettings();
  const mine = rows.filter((r) => r.entry.date === today);
  const tt = totals(mine);
  const day = limitStatus(settings.daily, spentOn(entries, (e) => e.date === today));
  const month = limitStatus(settings.monthly, spentOn(entries, (e) => e.date.slice(0, 7) === today.slice(0, 7)));
  return (
    <section className="lx-card cx-today" id="lg-sec-today" data-testid="ledger-today" aria-label="Today">
      <div className="lx-card__top">
        <span className="lx-card__label">{t("lg.today", { date: formatDrawDate(today, "short") })}</span>
        <b className={`cx-today__net ${tone(tt.net)}`}>{mine.length ? signed(tt.net) : t("lg.noTicketsYet")}</b>
      </div>
      <p className="lx-hint">{t("lg.hintToday")}</p>
      {next ? (
        <p className="cx-next" data-testid="ledger-next">
          <IconHourglass aria-hidden="true" /> {t("lg.nextDraw")} <b>{drawName(next.def.id)}</b>{next.date !== today ? ` ${t("lg.tomorrow")}` : ""} {t("lg.in")} <b>{untilText(next.at - now)}</b>
        </p>
      ) : null}
      {toClaim.length ? (
        <div className="cx-claims" data-testid="ledger-claims">
          <b>{toClaim.length === 1 ? t("lg.winToCollect", { amount: formatRupees(toClaimTotal) }) : t("lg.winsToCollect", { n: toClaim.length, amount: formatRupees(toClaimTotal) })}</b>
          <small>{t("lg.toCollectNote", { hours: CLAIM_REMINDER_HOURS })}</small>
          <ul>
            {toClaim.slice(0, 3).map((r) => (
              <li key={r.entry.id}>
                <button type="button" onClick={() => onOpen(r.entry)}>
                  <span>{ticketLabel(r.entry)} · {formatDrawDate(r.entry.date, "short")} · {r.entry.counter || t("lg.noShop")}</span>
                  <b>{formatRupees(r.won)}</b>
                </button>
              </li>
            ))}
          </ul>
          {toClaim.length > 3 ? <small>{t("lg.andMore", { n: toClaim.length - 3 })}</small> : null}
        </div>
      ) : null}
      <ul className="cx-draws">
        {defs.map((d) => {
          const res = results.get(drawIdOf({ drawDef: d.id, date: today }));
          const first = res?.tiers.find((x) => x.id === "first")?.entries[0];
          const my = mine.filter((r) => r.entry.drawDef === d.id);
          const dt = totals(my);
          const won = my.some((r) => r.status === "won");
          return (
            <li key={d.id} className={`cx-draw${won ? " cx-draw--won" : ""}`}>
              <span className="lx-avatar" aria-hidden="true">{timeTag(d.name)}</span>
              <span className="cx-draw__t">
                <b>{drawName(d.id)}</b>
                <small>{res ? <>{t("lg.resultLabel")} <span className="cx-draw__no">{first ?? t("lg.published")}</span>{res.verification !== "verified" ? ` · ${t("lg.provisional")}` : ""}</> : d.schedule ? t("lg.resultAt", { time: d.schedule.local_time.slice(0, 5) }) : t("lg.paused")}</small>
              </span>
              <span className="cx-draw__me">
                {my.length ? (
                  <>
                    <b className={won ? "lx-up" : undefined}>{won ? t("lg.won", { amount: formatRupees(dt.won) }) : res ? t("lg.noWin") : t("lg.waiting")}</b>
                    <small>{t("lg.bought", { n: dt.tickets, amount: formatRupees(dt.spent) })}</small>
                  </>
                ) : <small>{t("lg.noTickets")}</small>}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="cx-strip">
        <div><span>{t("lg.spentToday")}</span><b>{formatRupees(tt.spent)}</b></div>
        <div><span>{t("lg.wonToday")}</span><b>{formatRupees(tt.won)}</b></div>
      </div>
      {day || month ? (
        <div className="cx-limits">
          {day ? <LimitBar label={t("lg.dailyLimit")} s={day} /> : null}
          {month ? <LimitBar label={t("lg.monthlyLimit")} s={month} /> : null}
        </div>
      ) : null}
    </section>
  );
}

/* ---------- Alerts and limits ---------- */

function SettingsCard() {
  const settings = useLedgerSettings();
  const [daily, setDaily] = useState(settings.daily ? String(settings.daily) : "");
  const [monthly, setMonthly] = useState(settings.monthly ? String(settings.monthly) : "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [support, setSupport] = useState(notifySupport);
  const t = useT();

  async function toggleAlerts() {
    if (settings.winAlerts) return settingsStore().set({ winAlerts: false });
    if (support === "ask") {
      try { await Notification.requestPermission(); } catch { /* handled below */ }
      setSupport(notifySupport());
    }
    settingsStore().set({ winAlerts: true });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const d = parseLimit(daily);
    const m = parseLimit(monthly);
    if (typeof d === "string" || typeof m === "string") return setMsg({ ok: false, text: typeof d === "string" ? d : (m as string) });
    settingsStore().set({ daily: d, monthly: m });
    setMsg({ ok: true, text: t(d || m ? "lg.limitsSaved" : "lg.limitsOff") });
  }

  return (
    <section className="lx-card" id="lg-sec-alerts" aria-label={t("lg.alertsTitle")} data-testid="ledger-settings">
      <div className="lx-card__top"><h2>{t("lg.alertsTitle")}</h2></div>
      <p className="lx-hint">{t("lg.hintAlerts")}</p>
      <div className="cx-setting">
        <span><b>{t("lg.winAlerts")}</b><small>{t("lg.winAlertsBody")}</small></span>
        <button type="button" className="cx-switch" role="switch" aria-checked={settings.winAlerts} onClick={() => void toggleAlerts()} data-testid="ledger-alerts"><i /></button>
      </div>
      {settings.winAlerts ? (
        <p className="lx-note">
          {support === "ok" ? "On. You get an alert while the app is open or in the background. Alerts with the app fully closed come with sign-in." :
           support === "blocked" ? "Notifications are blocked for this site. Allow them in your browser's site settings. New wins still show at the top of your ledger." :
           "This view can't show phone notifications. New wins show at the top of your ledger; in the installed app they also come as alerts."}
        </p>
      ) : null}
      <form className="cx-limits-form" onSubmit={save} noValidate>
        <label className="lx-field"><span>{t("lg.dailyLimitField")}</span>
          <input value={daily} inputMode="decimal" placeholder={t("lg.off")} onChange={(e) => setDaily(e.target.value)} data-testid="ledger-limit-day" />
        </label>
        <label className="lx-field"><span>{t("lg.monthlyLimitField")}</span>
          <input value={monthly} inputMode="decimal" placeholder={t("lg.off")} onChange={(e) => setMonthly(e.target.value)} data-testid="ledger-limit-month" />
        </label>
        <button type="submit" className="lx-btn lx-btn--primary">{t("lg.saveLimits")}</button>
      </form>
      <p className="lx-note">{t("lg.limitsNote")}</p>
      {msg ? <p className={`lx-msg${msg.ok ? "" : " lx-msg--bad"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p> : null}
    </section>
  );
}

/* ---------- Export ---------- */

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
    <div className="lx-export">
      <button type="button" className="lx-btn" disabled={!rows.length} onClick={() => setNote(download(`${name}.csv`, csv(), "text/csv;charset=utf-8") ? "CSV file saved." : "This browser could not save the file. Use Copy CSV.")}>Export CSV</button>
      <button type="button" className="lx-btn" disabled={!rows.length} onClick={() => {
        document.documentElement.classList.add("print-ledger");
        const done = () => { document.documentElement.classList.remove("print-ledger"); window.removeEventListener("afterprint", done); };
        window.addEventListener("afterprint", done);
        try { window.print(); setNote("Choose “Save as PDF” in the print screen."); } catch { done(); setNote("Printing is not available here."); }
        setTimeout(done, 60_000);
      }}>Export PDF</button>
      <button type="button" className="lx-btn" disabled={!rows.length} onClick={() => {
        void navigator.clipboard?.writeText(csv()).then(() => setNote("CSV copied: paste it into a spreadsheet."), () => setNote("Copy is not available here."));
      }}>Copy CSV</button>
      {note ? <p className="lx-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- Page ---------- */

type Insight = "day" | "draw" | "shop";
const ROWS = 6;

/** In the sample, prizes from the last three days are still to collect; older ones count as collected. */
function withSampleClaims(list: LedgerEntry[], data: Result[], today: string): LedgerEntry[] {
  const byDraw = new Map(data.map((r) => [r.draw_id, r]));
  const won = list
    .filter((e) => outcome(e, byDraw.get(drawIdOf(e))).status === "won")
    .sort((a, b) => b.date.localeCompare(a.date) || b.drawDef.localeCompare(a.drawDef));
  const collected = new Set(won.filter((e) => e.date < addDays(today, -3)).map((e) => e.id));
  return list.map((e) => (collected.has(e.id) ? { ...e, claimedAt: `${e.date}T12:00:00.000Z` } : e));
}

export function LedgerPage() {
  const { api, clock, mode } = useApiRuntime();
  const tr = useT();
  const nowDate = useNow(60_000);
  const now = (clock ? clock() : nowDate).getTime();
  const defsQ = useDefinitions();
  const defs = useMemo(() => (defsQ.data?.data ?? []).filter((d) => isRelease1Draw(d.id)), [defsQ.data]);
  const tz = defs[0]?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, new Date(now));
  const entries = useLedgerEntries();
  const { results, error, loading } = useLedgerResults(entries);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>("day");
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<string | null>(null);
  const [form, setForm] = useState<{ editing: LedgerEntry | null; scan: boolean } | null>(null);
  const [showCal, setShowCal] = useState(true);
  const [insight, setInsight] = useState<Insight>("day");
  const [sampleNote, setSampleNote] = useState<string | null>(null);
  const [allRows, setAllRows] = useState(false);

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
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || a.entry.drawDef.localeCompare(b.entry.drawDef));
  const t = totals(inRange);
  const counts = { all: inRange.length, won: inRange.filter((r) => r.status === "won").length, waiting: inRange.filter((r) => r.status === "waiting").length, lost: inRange.filter((r) => r.status === "lost").length };
  const shown = filter === "all" ? inRange : inRange.filter((r) => r.status === filter);
  const current = shown.find((r) => r.entry.id === picked) ?? shown[0];
  const counters = [...new Set(entries.map((e) => e.counter).filter(Boolean))];
  const label = period === "day" ? formatDrawDate(selected, "long") : `${formatDrawDate(range[0], "short")} – ${formatDrawDate(range[1], "short")}`;
  // Charts over time use the period's days; a single day shows the week up to it.
  const trendDays = period === "day" ? datesIn(addDays(selected, -6), selected) : datesIn(range[0], range[1]);
  const trendRows = all.filter((r) => r.entry.date >= (trendDays[0] ?? "") && r.entry.date <= (trendDays[trendDays.length - 1] ?? ""));
  const allTotals = totals(all);
  const drawBars: Bar[] = defs
    .map((d) => ({ d, t: totals(inRange.filter((r) => r.entry.drawDef === d.id)) }))
    .filter((x) => x.t.tickets)
    .map(({ d, t: dt }) => ({ key: d.id, label: short(d.name).replace(/^Dear /, ""), value: dt.net, detail: `${short(d.name)}: ${dt.tickets} tickets, spent ${formatRupees(dt.spent)}, won ${formatRupees(dt.won)}` }));
  const dayBars: Bar[] = trendDays.map((d) => {
    const dt = totals(trendRows.filter((r) => r.entry.date === d));
    return { key: d, label: String(Number(d.slice(8))), value: dt.net, detail: formatDrawDate(d, "short") };
  });
  const hasSample = entries.some((e) => e.id.startsWith(SAMPLE_PREFIX));
  const alerts = useWinAlerts(all, drawName, !loading && !error && entries.length > 0);

  async function loadSample() {
    setSampleNote("Loading sample tickets…");
    try {
      const from = addDays(today, -13);
      const { data } = await api.listResults({ from, to: addDays(today, -1), limit: 100 });
      const def8 = defs.find((d) => /8\s*PM/i.test(d.name)) ?? defs[defs.length - 1];
      ledgerStore().replaceWhere((e) => e.id.startsWith(SAMPLE_PREFIX), withSampleClaims(sampleEntries(data, def8 ? { date: today, drawDef: def8.id } : null), data, today));
      setSelected(addDays(today, -1));
      setMonth(addDays(today, -1).slice(0, 7));
      setPeriod("week");
      setSampleNote(`Added sample tickets for ${data.length} draws over the last two weeks.`);
    } catch {
      setSampleNote("Could not load the demo results.");
    }
  }

  return (
    <CustomerShell>
      <div className="lx-stack ledger-report">
        <header className="lx-head">
          <div>
            <h1>{tr("lg.title")}</h1>
            <p>{tr("lg.lede", { days: KEEP_DAYS })}</p>
          </div>
          <div className="lx-head__actions">
            <button type="button" className="lx-btn lx-btn--icon" aria-label={tr("lg.scanAria")} onClick={() => setForm({ editing: null, scan: true })}><IconCamera /></button>
            <button type="button" className="lx-btn lx-btn--primary" onClick={() => setForm({ editing: null, scan: false })}><IconPlus aria-hidden="true" /> {tr("lg.addTickets")}</button>
          </div>
        </header>
        {mode === "mock" ? <p className="lx-demo">{tr("lg.mockNote")}</p> : null}
        {alerts.banner.length ? (
          <section className="cx-win" role="status" data-testid="ledger-win-banner">
            <IconCrown aria-hidden="true" />
            <div><b>{alerts.banner.length === 1 ? tr("lg.youWon") : tr("lg.newWins", { n: alerts.banner.length })}</b>{alerts.banner.map((l) => <span key={l}>{l}</span>)}</div>
            <button type="button" className="lx-btn lx-btn--round" aria-label={tr("lg.dismiss")} onClick={alerts.dismiss}><IconClose /></button>
          </section>
        ) : null}
        <p className="ledger-print-only">Dear Draw ledger · {label}{mode === "mock" ? " · synthetic demo data, not real results" : ""}</p>

        {!entries.length ? (
          <section className="lx-card cx-empty">
            <svg className="bz-wallet" viewBox="0 0 240 150" aria-hidden="true">
              <ellipse cx="120" cy="140" rx="92" ry="8" fill="#0d302c" opacity="0.14" />
              {([[-13, "#ffd05c", "1 PM", 0], [2, "#ff8f70", "6 PM", -1], [15, "#8fd8ee", "8 PM", -2]] as const).map(([deg, c, name, d]) => (
                <g key={name} transform={`rotate(${deg} 120 130)`}><g className="bz-wallet__t" style={{ animationDelay: `${d}s` }}><rect x="62" y="16" width="116" height="66" rx="10" fill={c} /><path d="M86 18v62" stroke="#0d302c" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="4 5" /><text x="132" y="45" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0d302c">{name}</text></g></g>
              ))}
              <rect x="34" y="66" width="172" height="74" rx="18" fill="#0f8372" /><path d="M34 86h172" stroke="#0a5a50" strokeWidth="4" /><path d="M44 130h152" stroke="#5cc7b0" strokeWidth="2" strokeDasharray="6 6" /><rect x="162" y="90" width="58" height="30" rx="15" fill="#c8f560" /><circle cx="180" cy="105" r="6" fill="#0a5a50" />
            </svg>
            <h2>{tr("lg.emptyTitle")}</h2>
            <p>{tr("lg.emptyBody")}</p>
            <div className="cx-empty__acts">
              <button type="button" className="lx-btn lx-btn--primary" onClick={() => setForm({ editing: null, scan: true })}><IconCamera aria-hidden="true" /> {tr("lg.scanTicket")}</button>
              <button type="button" className="lx-btn" onClick={() => setForm({ editing: null, scan: false })}>{tr("lg.typeIn")}</button>
              {mode === "mock" ? <button type="button" className="lx-btn" onClick={() => void loadSample()} data-testid="ledger-sample">{tr("lg.trySample")}</button> : null}
            </div>
            {sampleNote ? <p className="lx-note" role="status">{sampleNote}</p> : null}
          </section>
        ) : (
          <>
            <nav className="lx-jump" aria-label={tr("lg.onThisPage")}>
              <span className="lx-sub">{tr("lg.onThisPage")}</span>
              <div className="lx-jump__list">
                {([
                  ["lg-sec-today", tr("lg.jumpToday")],
                  ["lg-sec-pl", tr("lg.jumpPl")],
                  ["lg-sec-tickets", tr("lg.tickets")],
                  ["lg-sec-insights", tr("lg.insights")],
                  ["lg-sec-report", tr("lg.report")],
                  ["lg-sec-alerts", tr("lg.alertsTitle")]
                ] as const).map(([id, label]) => (
                  <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>{label}</button>
                ))}
              </div>
            </nav>
            <TodayCard
              defs={defs} results={results} rows={all} entries={entries} today={today} drawName={drawName} now={now}
              onOpen={(e) => { setSelected(e.date); setMonth(e.date.slice(0, 7)); setPeriod("day"); setFilter("all"); setPicked(e.id); requestAnimationFrame(() => document.querySelector('[data-testid="ledger-entry"]')?.scrollIntoView({ behavior: "smooth", block: "center" })); }}
            />
            <section className="lx-card cx-hero" id="lg-sec-pl" data-testid="ledger-summary">
              <div className="lx-card__top">
                <span className="lx-card__label">{tr(t.net > 0 ? "lg.profit" : "lg.loss")} · {period === "day" ? formatDrawDate(selected, "short") : tr(period === "week" ? "lg.thisWeek" : "lg.thisMonth")}</span>
                <span className={`lx-ico ${t.net > 0 ? "lx-ico--up" : "lx-ico--down"}`}><IconPulse aria-hidden="true" /></span>
              </div>
              <b className={`lx-value lx-value--hero ${tone(t.net)}`} data-testid="ledger-net">{signed(t.net)}</b>
              <p className="lx-hint">{tr("lg.hintSummary")}</p>
              <span className="lx-sub">{tr("lg.allDraws", { days: KEEP_DAYS })} <b className={tone(allTotals.net)}>{signed(allTotals.net)}</b></span>
              <TrendLine days={trendDays} rows={trendRows} />
              <div className="cx-strip">
                <div><span>{tr("lg.spent")}</span><b>{formatRupees(t.spent)}</b></div>
                <div><span>{tr("lg.wonLabel")}</span><b>{formatRupees(t.won)}</b></div>
                <div><span>{tr("lg.winningTickets")}</span><b>{t.winningTickets} / {t.tickets}</b></div>
                <div><span>{tr("lg.waiting")}</span><b>{t.waiting}</b></div>
              </div>
              {t.provisional ? <span className="lx-sub">{tr("lg.provisionalNote")}</span> : null}
            </section>

            <div className="lx-filters">
              <div className="lx-seg" role="group" aria-label={tr("lg.period")}>
                {(["day", "week", "month"] as const).map((p) => (
                  <button type="button" key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{tr(p === "day" ? "lg.day" : p === "week" ? "lg.week" : "lg.month")}</button>
                ))}
              </div>
              <button type="button" className="lx-range" aria-expanded={showCal} onClick={() => setShowCal((s) => !s)}><IconHistory aria-hidden="true" /> {label}</button>
            </div>

            <div className="lx-grid lx-grid--side">
              {showCal ? <Calendar month={month} setMonth={setMonth} selected={selected} onSelect={(d) => { setSelected(d); setPeriod("day"); setPicked(null); }} markers={markers} today={today} /> : null}

              <section className="lx-panel" id="lg-sec-tickets" aria-label={tr("lg.tickets")}>
                <div className="lx-panel__head">
                  <h2>{tr("lg.tickets")}</h2>
                  <div className="lx-seg" role="group" aria-label={tr("lg.show")}>
                    {(["all", "won", "waiting", "lost"] as const).map((f) => (
                      <button type="button" key={f} aria-pressed={filter === f} onClick={() => { setFilter(f); setPicked(null); }}>
                        {tr(f === "all" ? "lg.all" : f === "won" ? "lg.wonFilter" : f === "waiting" ? "lg.waiting" : "lg.noWin")} <b>{counts[f]}</b>
                      </button>
                    ))}
                  </div>
                </div>
                <p className="lx-hint">{tr("lg.hintTickets")}</p>
                {shown.length ? (
                  <div className="lx-panel__body">
                    <div className="lx-grid" style={{ gap: 8 }}>
                    <ul className="lx-list">
                      {(allRows ? shown : shown.slice(0, ROWS)).map((r) => {
                        const dn = drawName(r.entry.drawDef);
                        return (
                          <li key={r.entry.id}>
                            <button type="button" className="lx-row" aria-pressed={current?.entry.id === r.entry.id} onClick={() => setPicked(r.entry.id)}>
                              <span className="lx-avatar" aria-hidden="true">{timeTag(dn)}</span>
                              <span className="lx-row__t"><b>{r.entry.number} × {r.entry.count}</b><small>{seriesLabel(r.entry)} · {period === "day" ? dn : `${formatDrawDate(r.entry.date, "short")} · ${dn}`} · {r.entry.counter || "No shop"}</small></span>
                              <span className="lx-row__amt"><span className={r.net > 0 ? "lx-up" : undefined}>{signed(r.net)}</span><StatusPill r={r} /></span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {shown.length > ROWS ? (
                      <button type="button" className="lx-btn cx-more" onClick={() => setAllRows((v) => !v)}>{allRows ? tr("lg.showFewer") : tr("lg.showAll", { n: shown.length })}</button>
                    ) : null}
                    </div>
                    {current ? (
                      <Detail
                        key={current.entry.id} r={current} drawName={drawName(current.entry.drawDef)} tz={tz}
                        locked={isLocked(current.entry, defs, now)} lockTime={lockAt(current.entry, defs)}
                        onEdit={() => setForm({ editing: current.entry, scan: false })}
                      />
                    ) : null}
                  </div>
                ) : (
                  <p className="lx-panel__empty">{tr(inRange.length ? "lg.noTicketsGroup" : "lg.noTicketsDates")}</p>
                )}
                {period === "day" && inRange.length ? <p className="lx-panel__foot">{tr("lg.deletedOn", { date: formatDrawDate(deleteOn({ date: selected }), "short") })}</p> : null}
              </section>
            </div>

            <div className="lx-grid lx-grid--2">
              <section className="lx-card" id="lg-sec-insights" aria-label={tr("lg.insights")}>
                <div className="lx-card__top">
                  <h2>{tr("lg.insights")}</h2>
                  <div className="cx-tabs" role="group" aria-label={tr("lg.insights")}>
                    {(["day", "draw", "shop"] as const).map((k) => (
                      <button type="button" key={k} aria-pressed={insight === k} onClick={() => setInsight(k)}>{tr(k === "day" ? "lg.byDay" : k === "draw" ? "lg.byDraw" : "lg.byShop")}</button>
                    ))}
                  </div>
                </div>
                <p className="lx-hint">{tr("lg.hintInsights")}</p>
                {insight === "day" ? <PlBars bars={dayBars} dense={dayBars.length > 10} label="Profit or loss by day" /> : null}
                {insight === "draw" ? (drawBars.length ? <PlBars bars={drawBars} label="Profit or loss by draw" /> : <p className="lx-readout">No tickets in this period.</p>) : null}
                {insight === "shop" ? <ShopBars rows={inRange} /> : null}
              </section>

              <section className="lx-card" id="lg-sec-report" aria-label={tr("lg.report")}>
                <div className="lx-card__top"><h2>{tr("lg.report")}</h2><span className="lx-ico lx-ico--violet"><IconLedger aria-hidden="true" /></span></div>
                <p className="lx-hint">{tr("lg.hintReport")}</p>
                <Exporter rows={inRange} period={period} range={range} drawName={drawName} />
                <details>
                  <summary>Show as table</summary>
                  <table className="lx-table">
                    <thead><tr><th scope="col">Draw / shop</th><th scope="col">Tickets</th><th scope="col">Spent</th><th scope="col">Won</th><th scope="col">P/L</th></tr></thead>
                    <tbody>
                      {defs.map((d) => {
                        const dt = totals(inRange.filter((r) => r.entry.drawDef === d.id));
                        return dt.tickets ? <tr key={d.id}><th scope="row">{short(d.name)}</th><td>{dt.tickets}</td><td>{formatRupees(dt.spent)}</td><td>{formatRupees(dt.won)}</td><td className={tone(dt.net)}>{signed(dt.net)}</td></tr> : null;
                      })}
                      {byCounter(inRange).map((c) => <tr key={`s-${c.counter}`}><th scope="row">{c.counter}</th><td>{c.tickets}</td><td>{formatRupees(c.spent)}</td><td>{formatRupees(c.won)}</td><td className={tone(c.net)}>{signed(c.net)}</td></tr>)}
                    </tbody>
                  </table>
                </details>
                <details>
                  <summary>Prize amounts</summary>
                  <table className="lx-table">
                    <thead><tr><th scope="col">Prize</th><th scope="col">Per ticket</th><th scope="col">Match</th></tr></thead>
                    <tbody>{PRIZES.map((p) => <tr key={p.id}><th scope="row">{p.label}</th><td>{formatRupees(p.amount)}</td><td>{p.rule}</td></tr>)}</tbody>
                  </table>
                  <p className="lx-note">With the 1st-prize number and series, one ticket of the set wins the 1st prize and the rest win consolation. 2nd to 5th prizes are paid on every ticket of the set; each set counts once, at its highest prize.</p>
                </details>
                {mode === "mock" ? (
                  <div className="lx-export" data-testid="ledger-sample-tools">
                    <button type="button" className="lx-btn" onClick={() => void loadSample()} data-testid="ledger-sample">{hasSample ? "Reload sample tickets" : "Add sample tickets"}</button>
                    {hasSample ? <button type="button" className="lx-btn" onClick={() => { ledgerStore().replaceWhere((e) => e.id.startsWith(SAMPLE_PREFIX), []); setSampleNote("Sample tickets removed."); }}>Remove sample tickets</button> : null}
                    {sampleNote ? <p className="lx-note" role="status">{sampleNote}</p> : null}
                  </div>
                ) : null}
              </section>
            </div>
            <SettingsCard />
          </>
        )}

        <table className="lx-table ledger-print-only">
          <thead><tr><th>Date</th><th>Draw</th><th>Ticket</th><th>Shop</th><th>Cost</th><th>Won</th><th>P/L</th></tr></thead>
          <tbody>{inRange.map((r) => <tr key={r.entry.id}><td>{r.entry.date}</td><td>{drawName(r.entry.drawDef)}</td><td>{ticketLabel(r.entry)} × {r.entry.count}</td><td>{r.entry.counter}</td><td>{formatRupees(r.cost)}</td><td>{formatRupees(r.won)}</td><td>{signed(r.net)}</td></tr>)}</tbody>
        </table>

        {error ? <ErrorBlock error={error} /> : null}
      </div>

      {form ? (
        <CxSheet title={form.editing ? tr("form.editTitle", { ticket: ticketLabel(form.editing) }) : tr("form.addTitle")} onClose={() => setForm(null)} testId="ledger-sheet">
          <TicketForm
            key={form.editing?.id ?? "new"} defs={defs} today={today} counters={counters} editing={form.editing}
            onDone={() => setForm(null)} startScan={form.scan ? 1 : 0} entries={entries}
          />
        </CxSheet>
      ) : null}
    </CustomerShell>
  );
}
