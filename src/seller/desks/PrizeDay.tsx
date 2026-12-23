import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useApiRuntime } from "../../api/context";
import type { Result } from "../../api/types";
import { IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { FIRST_PRIZE_TAX, formatRupees, PRIZES, round2, type TierId } from "../../ledger/domain";
import { addDays, drawInstant, SLOTS } from "../../premium/draws";
import { SLOT_LABEL, type DrawSlot } from "../../premium/receipt";
import { plural, prizeKey, type PrizeLine } from "../book";
import { drawIdOfBundle } from "../domain";
import { drawOf, monthOf } from "../edits";
import { NameIt } from "./forms";
import { useGuard } from "./view";

const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };
const digits = (e: string) => /(\d+)$/.exec(e)?.[1] ?? "";

/** A month, a day at a time, with a mark on each day one of the shop's numbers won. */
export function PrizeMonth({ day, today, first, prizes, onPick }: { day: string; today: string; first: string; prizes: PrizeLine[]; onPick: (day: string) => void }) {
  const month = monthOf(day);
  const start = `${month}-01`;
  const next = monthOf(addDays(start, 31));
  const last = addDays(`${next}-01`, -1);
  const lead = new Date(`${start}T00:00:00Z`).getUTCDay();
  const count = Number(last.slice(8));
  const won = new Map<string, "due" | "in">();
  for (const p of prizes) if (won.get(p.bundle.date) !== "due") won.set(p.bundle.date, p.collected ? "in" : "due");
  const clamp = (d: string) => (d > today ? today : d < first ? first : d);
  const name = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00Z`));
  return (
    <section className="wins__month" aria-label="Choose a day">
      <div className="wins__bar">
        <button type="button" aria-label="Month before" disabled={monthOf(first) >= month} onClick={() => onPick(clamp(addDays(start, -1)))}><IconChevronLeft aria-hidden="true" /></button>
        <h2>{name}</h2>
        <button type="button" aria-label="Month after" disabled={next > monthOf(today)} onClick={() => onPick(clamp(addDays(last, 1)))}><IconChevronRight aria-hidden="true" /></button>
      </div>
      <ul className="wins__cal">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <li key={`h${i}`} aria-hidden="true">{d}</li>)}
        {Array.from({ length: count }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, "0")}`;
          const w = won.get(d);
          return <li key={d} style={i ? undefined : { gridColumnStart: lead + 1 }}><button type="button" disabled={d > today || d < first} aria-pressed={d === day} data-won={w} aria-label={`${formatDrawDate(d, "short")}${w === "due" ? ", prize to collect" : w ? ", prizes collected" : ""}`} onClick={() => onPick(d)}>{i + 1}</button></li>;
        })}
      </ul>
      <p className="wins__key"><span><i />To collect</span><span><i data-in />Collected</span></p>
    </section>
  );
}

/** One winning number of the shop. The customer can be paid here or go elsewhere, and that decides what the agency owes. */
export function WinCard({ p }: { p: PrizeLine }) {
  const guard = useGuard();
  const [n, setN] = useState<number | null>(null);
  const key = prizeKey(p);
  const each = round2(p.buyerPrize / Math.max(1, p.tickets));
  const who = p.sale?.who ?? "The customer";
  const part = p.due > 0 && p.due < p.claim;
  return (
    <li data-tone={TONE[p.bundle.slot]} data-testid="win">
      <div className="wins__num"><small>{p.tierLabel}</small><b>{p.number}</b><small>{drawOf(p.bundle).replace("Dear ", "")}</small></div>
      <div className="wins__money">
        <strong>{formatRupees(p.claim)}</strong>
        <p>{plural(p.tickets)}, {p.part === "sold" ? `sold to ${p.sale?.who ?? "unknown customer"}` : "not sold, kept by you"}</p>
        <dl className="wins__sum">
          {p.part === "sold" ? <div><dt>Customer won</dt><dd>{formatRupees(p.buyerPrize)}</dd></div> : <div><dt>Ticket prize{p.tierId === "first" ? " after tax" : ""}</dt><dd>{formatRupees(p.prize)}</dd></div>}
          {p.cash ? <div><dt>You paid them</dt><dd>{formatRupees(p.cash)}</dd></div> : null}
          <div><dt>Your seller prize</dt><dd>{formatRupees(p.seller)}</dd></div>
          <div><dt>{p.tierId === "first" && p.part === "kept" ? "Yours in all" : "Agency owes you"}</dt><dd>{formatRupees(p.due)}</dd></div>
        </dl>
      </div>
      <div className="wins__card">
        {p.part === "sold" && !p.sale?.credit ? <NameIt who={p.sale?.who} onSave={(name, done) => guard({ kind: "winner", bundle: p.bundle.id, num: p.number, who: name }, done)} /> : null}
        {p.part !== "sold" ? null : p.tierId === "first" ? <p className="wins__cash">Don't pay this one yourself. The customer claims it from the Director of State Lotteries within 30 days.</p> : (
          <div className="wins__cash">
            {n !== null ? (
              <>
                <p>How many tickets did you pay for?</p>
                <div className="wins__step"><button type="button" aria-label="One ticket fewer" disabled={n <= 0} onClick={() => setN(n - 1)}>−</button><b aria-live="polite">{n} of {p.tickets}, {formatRupees(round2(n * each))}</b><button type="button" aria-label="One ticket more" disabled={n >= p.tickets} onClick={() => setN(n + 1)}>+</button></div>
                <button type="button" className="btn" onClick={() => guard({ kind: "cash", bundle: p.bundle.id, key, tickets: n }, () => setN(null))} data-testid="cash-save">Check and save</button>
                <button type="button" onClick={() => setN(null)}>Go back</button>
              </>
            ) : p.cashed ? (
              <><p>You paid {who === "The customer" ? "the customer" : who} for {p.cashed} of {plural(p.tickets)}.</p><button type="button" onClick={() => setN(p.cashed)}>Change this</button></>
            ) : <button type="button" onClick={() => setN(p.tickets)}>{who} took the prize money from me</button>}
          </div>
        )}
        <button type="button" className="wins__got" aria-pressed={p.collected} aria-label={`${p.number} ${p.tierLabel} collected`} onClick={() => guard({ kind: "collect", items: [{ bundle: p.bundle.id, key }], yes: !p.collected })}><i aria-hidden="true">{p.collected ? <IconCheck /> : null}</i>{p.collected ? "Collected" : part ? `I got the other ${formatRupees(p.due)}` : "I got this money"}</button>
      </div>
    </li>
  );
}

const useDay = (day: string) => {
  const { api, mode } = useApiRuntime();
  return useQuery({ queryKey: ["results", mode, "shop-day", day], queryFn: async ({ signal }) => (await api.listResults({ from: day, to: day, limit: 100 }, signal)).data, refetchInterval: 60_000 });
};

function Gazette({ r, slot, mine }: { r: Result; slot: DrawSlot; mine: PrizeLine[] }) {
  const lit = (tier: string, e: string) => mine.some((p) => p.tierId === tier && p.number.endsWith(digits(e)));
  return (
    <details className="gaz" data-tone={TONE[slot]} data-testid="gazette">
      <summary><span><strong>{SLOT_LABEL[slot]}</strong>{r.verification === "verified" ? "" : "Provisional. "}{mine.length ? `${mine.length} of your numbers won` : "None of yours won"}</span><b>{r.tiers[0]?.entries[0] ?? ""}</b><IconChevronDown aria-hidden="true" /></summary>
      <div>
        {r.tiers.map((t) => {
          const prize = PRIZES.find((p) => p.id === (t.id as TierId));
          const own = mine.filter((p) => p.tierId === t.id);
          const customers = round2(own.reduce((s, p) => s + p.buyerPrize, 0));
          return (
            <section key={t.id}>
              <h4>{t.label}{prize ? <span>{formatRupees(prize.amount)}</span> : null}</h4>
              <p>{prize ? `Seller prize ${formatRupees(prize.seller)} a ticket` : ""}{own.length ? `. You had ${plural(own.reduce((s, p) => s + p.tickets, 0))}${customers ? `, and customers won ${formatRupees(customers)}` : ""}` : ""}.</p>
              <ul data-wide={t.entries.some((e) => e.length > 5) || undefined}>{t.entries.map((e, i) => <li key={`${e}${i}`} data-mine={lit(t.id, e) || undefined}>{e}{lit(t.id, e) ? <span className="visually-hidden">, yours</span> : null}</li>)}</ul>
            </section>
          );
        })}
      </div>
    </details>
  );
}

/** Every winning number of one day's draws. */
export function DayGazette({ day, now, prizes }: { day: string; now: number; prizes: PrizeLine[] }) {
  const q = useDay(day);
  const by = new Map((q.data ?? []).map((r) => [r.draw_id, r]));
  return (
    <>
      {q.error ? <p className="field__error">Results could not be loaded. Trying again.</p> : null}
      {SLOTS.map((slot) => {
        const r = by.get(drawIdOfBundle({ date: day, slot }));
        if (r) return <Gazette key={slot} r={r} slot={slot} mine={prizes.filter((p) => p.bundle.slot === slot)} />;
        return <p key={slot} className="gaz__soon"><strong>{SLOT_LABEL[slot]}</strong><br />{q.isPending ? "Loading the result…" : drawInstant(day, slot) > now ? "Not drawn yet." : "No result published yet."}</p>;
      })}
    </>
  );
}

export function PrizeChart() {
  return (
    <details className="wins__chart">
      <summary>Prize chart for one ticket</summary>
      <div>
        <table>
          <thead><tr><th scope="col">Prize</th><th scope="col">Customer</th><th scope="col">Seller</th></tr></thead>
          <tbody>{PRIZES.map((p) => <tr key={p.id}><th scope="row">{p.label}</th><td>{formatRupees(p.amount)}</td><td>{formatRupees(p.seller)}</td></tr>)}</tbody>
        </table>
        <p>The 1st prize is claimed from the Director of State Lotteries within 30 days, and {FIRST_PRIZE_TAX * 100}% tax is cut from it. The others have no tax cut and are claimed from the retailer, stockist or agent.</p>
      </div>
    </details>
  );
}
