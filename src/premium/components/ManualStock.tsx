import { useState } from "react";
import { Reel } from "../../components/Reel";
import { SERIES_LETTERS, SERIES_NUMBERS } from "../../app/release";
import { IconPlus } from "../../components/icons";
import { nextDrawDate, SLOTS } from "../draws";
import { codeForPerNumber, SLOT_LABEL, SLOT_LETTER, type DrawSlot, type StockBatch } from "../receipt";

const PER = [5, 10, 30, 50, 100, 200];

export function ManualStock({ onAdd }: { onAdd: (b: StockBatch) => void }) {
  const [slot, setSlot] = useState<DrawSlot>("1pm");
  const [date, setDate] = useState(() => nextDrawDate("1pm", Date.now()));
  const [sn, setSn] = useState<string | null>(null);
  const [sl, setSl] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [per, setPer] = useState(5);
  const f = Number(from);
  const t = to ? Number(to) : f;
  const ok = sn && sl && /^\d{5}$/.test(from) && (!to || /^\d{5}$/.test(to)) && t >= f;
  const count = ok ? t - f + 1 : 0;

  return (
    <form
      className="manual-stock"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        onAdd({ id: `m${Date.now().toString(36)}`, slot, code: `${SLOT_LETTER[slot]}${codeForPerNumber(per)}`, perNumber: per, drawDate: date, series: `${sn}${sl}`, from: f, to: t, qty: count * per, sold: [] });
        setFrom("");
        setTo("");
      }}
    >
      <div className="chips" role="group" aria-label="Draw">
        {SLOTS.map((s) => (
          <button key={s} type="button" className="chip" aria-pressed={slot === s} onClick={() => { setSlot(s); setDate(nextDrawDate(s, Date.now())); }}>
            {SLOT_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="manual-stock__grid">
        <label className="field">
          <span className="field__label">Draw date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="field">
          <span className="field__label">Series</span>
          <div className="ticket__prefix">
            <Reel label="Series number" options={SERIES_NUMBERS} value={sn} onChange={setSn} />
            <Reel label="Series letter" options={SERIES_LETTERS} value={sl} onChange={setSl} />
          </div>
        </div>
        <label className="field">
          <span className="field__label">First number</span>
          <input className="input ticket-digits" inputMode="numeric" maxLength={5} placeholder="54650" value={from} onChange={(e) => setFrom(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="field">
          <span className="field__label">Last number (blank for one)</span>
          <input className="input ticket-digits" inputMode="numeric" maxLength={5} placeholder="54699" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="field">
          <span className="field__label">Tickets per number</span>
          <select className="input" value={per} onChange={(e) => setPer(Number(e.target.value))}>
            {PER.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <p className="card__meta">{ok ? `${count} numbers × ${per} = ${count * per} tickets` : "Pick a series and type the numbers."}</p>
      <button type="submit" className="btn btn--primary" disabled={!ok}>
        <IconPlus aria-hidden="true" /> Add to stock
      </button>
    </form>
  );
}
