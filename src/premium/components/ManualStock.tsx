import { useRef, useState, type FormEvent } from "react";
import { IconCheck, IconPlus } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { addDays, istDate, nextDrawDate, nextSlot, SLOTS } from "../draws";
import { lastPurchase, readPurchase } from "../purchase";
import { PurchaseBox } from "./PurchaseBox";
import { codeForPerNumber, expandTo, SLOT_LABEL, SLOT_LETTER, type DrawSlot, type StockBatch } from "../receipt";

const pad = (n: number) => String(n).padStart(5, "0");
const HOLD = [1, 5, 10, 30, 50, 100, 200];
const MOST = 1000;

/**
 * Typing a ticket in: the two parts printed on it, then Add. A row of numbers
 * and another date are there for those who need them, folded away.
 */
export function ManualStock({ existing, onAdd, onUndo }: { existing: StockBatch[]; onAdd: (b: StockBatch) => void; onUndo: (id: string) => void }) {
  const [slot, setSlot] = useState<DrawSlot>(() => nextSlot(Date.now()));
  const [otherDate, setOtherDate] = useState("");
  const [series, setSeries] = useState("");
  const [num, setNum] = useState("");
  const [row, setRow] = useState(false);
  const [last, setLast] = useState("");
  const [hold, setHold] = useState(1);
  const [buy, setBuy] = useState(() => lastPurchase(existing));
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; text: string } | null>(null);
  const seriesBox = useRef<HTMLInputElement>(null);
  const numBox = useRef<HTMLInputElement>(null);
  const lastBox = useRef<HTMLInputElement>(null);

  const now = useNow(60_000).getTime();
  const today = istDate(now);
  const dayOf = (s: DrawSlot) => (nextDrawDate(s, now) === today ? "Today" : "Tomorrow");
  const from = Number(num);
  const to = row && last ? expandTo(from, last) : from;
  const count = num.length === 5 && to >= from ? to - from + 1 : 0;

  /** Accepts the series alone, or a whole ticket typed or pasted in one go. */
  const typeSeries = (raw: string) => {
    const v = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
    const s = v.slice(0, 3);
    setSeries(s);
    setErr(null);
    if (/^\d{2}[A-Z]$/.test(s)) {
      if (v.length > 3) setNum(v.slice(3).replace(/\D/g, "").slice(0, 5));
      numBox.current?.focus();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAdded(null);
    const fail = (msg: string, box: typeof numBox) => { setErr(msg); box.current?.focus(); };
    if (!/^\d{2}[A-Z]$/.test(series)) return fail("The first box needs 2 digits and a letter, like 78G.", seriesBox);
    if (num.length !== 5) return fail("The ticket number needs 5 digits.", numBox);
    if (row && !last) return fail("Type the last number of the row.", lastBox);
    if (to < from) return fail("The last number is smaller than the first.", lastBox);
    if (count > MOST) return fail(`Add up to ${MOST} numbers at a time.`, lastBox);
    const purchase = readPurchase(buy);
    if (typeof purchase === "string") return setErr(purchase);
    const drawDate = otherDate || nextDrawDate(slot, Date.now());
    const twin = existing.find((b) => b.slot === slot && b.drawDate === drawDate && b.series === series && b.from <= to && b.to >= from);
    if (twin) return fail(`${series} ${pad(Math.max(from, twin.from))} is already in your stock for this draw.`, numBox);
    const id = `m${Date.now().toString(36)}${pad(from)}`;
    onAdd({ id, slot, code: `${SLOT_LETTER[slot]}${codeForPerNumber(hold)}`, perNumber: hold, drawDate, series, from, to, qty: count * hold, sold: [], ...(purchase ? { buy: purchase } : {}) });
    setErr(null);
    setAdded({ id, text: `${series} ${pad(from)}${to > from ? ` to ${pad(to)}` : ""}` });
    setNum("");
    setLast("");
    numBox.current?.focus();
  };

  return (
    <form className="one" onSubmit={submit} noValidate data-testid="manual-stock">
      <div className="one__draws" role="group" aria-label="Draw">
        {SLOTS.map((s) => (
          <button key={s} type="button" aria-pressed={slot === s} onClick={() => { setSlot(s); setErr(null); }}>
            {SLOT_LABEL[s].replace("Dear ", "")}<small>{otherDate ? "Other date" : dayOf(s)}</small>
          </button>
        ))}
      </div>

      <div className="one__ticket">
        <p>Type it as printed on the ticket</p>
        <div>
          <input ref={seriesBox} className="input" aria-label="Series, like 78G" placeholder="78G" value={series} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => typeSeries(e.target.value)} data-testid="one-series" />
          <input ref={numBox} className="input" aria-label="Ticket number" placeholder="54650" inputMode="numeric" autoComplete="off" maxLength={5} value={num} onChange={(e) => { setNum(e.target.value.replace(/\D/g, "")); setErr(null); }} data-testid="one-number" />
        </div>
        {row ? (
          <label className="one__last">
            <span>up to</span>
            <input ref={lastBox} className="input" aria-label="Last number of the row" placeholder="54699" inputMode="numeric" autoComplete="off" maxLength={5} value={last} onChange={(e) => { setLast(e.target.value.replace(/\D/g, "")); setErr(null); }} data-testid="one-last" />
          </label>
        ) : null}
      </div>

      <fieldset className="one__hold">
        <legend>How many tickets {row ? "of each number" : "with this number"}?</legend>
        {HOLD.map((n) => <button key={n} type="button" aria-pressed={hold === n} onClick={() => setHold(n)}>{n}</button>)}
      </fieldset>

      <PurchaseBox value={buy} onChange={(v) => { setBuy(v); setErr(null); }} tickets={Math.max(1, count) * hold} />

      {err ? <p className="field__error" role="alert">{err}</p> : null}
      <button type="submit" className="btn btn--primary one__add" data-testid="one-add">
        <IconPlus aria-hidden="true" /> {count > 1 ? `Add ${count} numbers` : "Add this ticket"}
      </button>
      {added ? (
        <p className="one__added" role="status"><IconCheck aria-hidden="true" /><span><strong>{added.text}</strong> added</span>
          <button type="button" onClick={() => { onUndo(added.id); setAdded(null); }}>Undo</button>
        </p>
      ) : null}

      <div className="one__more">
        <button type="button" aria-pressed={row} onClick={() => { setRow(!row); setLast(""); setErr(null); }}>{row ? "Just one number" : "Add a row of numbers"}</button>
        <label>Other draw date
          <input className="input" type="date" value={otherDate} min={today} max={addDays(today, 30)} onChange={(e) => setOtherDate(e.target.value)} />
        </label>
      </div>
    </form>
  );
}
