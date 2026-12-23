import { useState } from "react";
import { Link } from "react-router";
import { IconChevronDown, IconChevronLeft } from "../../components/icons";
import { formatRupees, round2 } from "../../ledger/domain";
import { addDays, drawInstant } from "../../premium/draws";
import type { StockBatch } from "../../premium/receipt";
import { agencies, boughtLines, customers, plural, plusMinus, prizeLines, unsoldLines, type PrizeLine, type SoldLine } from "../book";
import { balances, SELLER_KEEP_DAYS, shopTotals, type BundleOutcome } from "../domain";
import { creditTotals } from "../stream";
import { saveFile, type Saved } from "../download";
import { askText, drawOf, rangeOf, takeBack } from "../edits";
import { tablesPdf } from "../pdf";
import { ProfitLine } from "../ProfitLine";
import type { ShopLedger } from "../store";
import { paidText, profitRows, REPORTS, reportTables, tablesCsv, type ProfitUnit, type Report } from "../tables";
import { Chips, DeskHead, Figures, LineRow, None, PartyRow, PeriodBar, Statement, Tabs, Trail } from "./parts";
import { toneOf, type View } from "./view";
import { PartySheet } from "./sheets";

export interface DeskProps {
  v: View;
  now: number;
  today: string;
  ledger: ShopLedger;
  batches: StockBatch[];
  /** Every bundle, worked out. */
  rows: BundleOutcome[];
  /** Those in the chosen period, and the sales from them. */
  inPeriod: BundleOutcome[];
  sold: SoldLine[];
  shop: string;
  openBundle: (id: string) => void;
  openSale: (key: string) => void;
}
const sum = <T,>(xs: T[], f: (x: T) => number) => round2(xs.reduce((s, x) => s + f(x), 0));

function BackTo({ label, v }: { label: string; v: View }) {
  return <button type="button" className="bank-back" onClick={() => v.set({ who: null })}><IconChevronLeft aria-hidden="true" />{label}</button>;
}

export function BoughtDesk({ v, today, inPeriod, openBundle }: DeskProps) {
  const pay = v.part ?? "all";
  const lines = boughtLines(inPeriod.map((r) => r.bundle)).filter((l) => pay === "all" || (pay === "credit") === (l.bundle.paid === "credit"));
  const list = agencies(lines);
  const one = v.who === null ? undefined : list.find((a) => a.name.toLowerCase() === v.who?.toLowerCase());
  const shown = one?.lines ?? lines;
  return (
    <section className="bank" data-testid="desk-bought">
      <DeskHead title="Tickets bought">Every bundle you added on your desk, by agency.</DeskHead>
      <PeriodBar v={v} today={today} />
      <Figures items={[{ label: "Tickets", value: sum(shown, (l) => l.tickets).toLocaleString("en-IN") }, { label: "Bought for", value: formatRupees(sum(shown, (l) => l.amount)) }, { label: "Still to pay", value: formatRupees(sum(shown, (l) => l.due)) }]} />
      <Chips label="Payment" value={pay} items={[["all", "All"], ["cash", "Cash"], ["credit", "Credit"]]} onPick={(x) => v.set({ part: x === "all" ? null : x })} />
      {v.who !== null ? (
        <>
          <BackTo label="All agencies" v={v} />
          <h2>{one?.name ?? v.who}</h2>
          {one ? <ul className="sl-list">{one.lines.map((l) => <li key={l.bundle.id}><LineRow title={l.bundle.series} nums={rangeOf(l.bundle)} sub={`${drawOf(l.bundle)} · ${plural(l.tickets)} × ${l.price ? formatRupees(l.price) : "no price"}`} amount={formatRupees(l.amount)} tag={paidText(l.bundle.paid === "credit", l.due)} due={l.due > 0} onOpen={() => openBundle(l.bundle.id)} /></li>)}</ul> : <None>Nothing from them for these dates.</None>}
        </>
      ) : list.length ? (
        <ul className="sl-list">{list.map((a) => <li key={a.name}><PartyRow name={a.name} sub={plural(a.tickets)} amount={a.amount} due={a.due} dueText="to pay" onOpen={() => v.set({ who: a.name }, true)} /></li>)}</ul>
      ) : <None>No tickets bought for these dates.</None>}
    </section>
  );
}

export function SoldDesk({ v, now, today, inPeriod, sold, openBundle, openSale }: DeskProps) {
  const tab = v.tab === "returned" || v.tab === "kept" ? v.tab : "customers";
  const pay = v.part ?? "all";
  const lines = sold.filter((l) => pay === "all" || (pay === "credit") === l.due > 0);
  const list = customers(lines);
  const one = v.who === null ? undefined : list.find((c) => (c.unknown ? "?" : c.name.toLowerCase()) === v.who?.toLowerCase());
  const shown = one?.lines ?? lines;
  const rest = tab === "customers" ? [] : unsoldLines(inPeriod.map((r) => r.bundle), tab, now);
  const pick = (x: string) => v.set({ tab: x === "customers" ? null : x, who: null, part: null });
  return (
    <section className="bank" data-testid="desk-sold">
      <DeskHead title="Tickets sold">Who took which tickets, and what came of the rest.</DeskHead>
      <PeriodBar v={v} today={today} />
      <Tabs label="Sold or not" value={tab} items={[["customers", "Sold"], ["returned", "Returned"], ["kept", "Not returned"]]} onPick={pick} />
      {tab === "customers" ? (
        <>
          <Figures items={[{ label: "Tickets", value: sum(shown, (l) => l.tickets).toLocaleString("en-IN") }, { label: "Sold for", value: formatRupees(sum(shown, (l) => l.amount)) }, { label: "On credit", value: formatRupees(sum(shown, (l) => l.due)) }]} />
          <Chips label="Payment" value={pay} items={[["all", "All"], ["paid", "Paid"], ["credit", "On credit"]]} onPick={(x) => v.set({ part: x === "all" ? null : x })} />
          {v.who !== null ? (
            <>
              <BackTo label="All customers" v={v} />
              <h2>{one?.name ?? (v.who === "?" ? "Unknown customer" : v.who)}</h2>
              {one ? <ul className="sl-list">{one.lines.map((l) => <li key={l.key}><LineRow title={l.series} nums={l.text} sub={`${drawOf(l)} · ${plural(l.tickets)} × ${formatRupees(l.price)}`} amount={formatRupees(l.amount)} tag={l.due > 0 ? `${formatRupees(l.due)} on credit` : "Paid"} due={l.due > 0} onOpen={() => openSale(l.key)} /></li>)}</ul> : <None>Nothing here for these dates.</None>}
            </>
          ) : list.length ? (
            <ul className="sl-list">{list.map((c) => <li key={c.unknown ? "?" : c.name}><PartyRow name={c.name} unknown={c.unknown} sub={plural(c.tickets)} amount={c.amount} due={c.due} dueText="on credit" onOpen={() => v.set({ who: c.unknown ? "?" : c.name }, true)} /></li>)}</ul>
          ) : <None>No tickets sold for these dates.</None>}
        </>
      ) : (
        <>
          <Figures items={[{ label: "Tickets", value: sum(rest, (l) => l.tickets).toLocaleString("en-IN") }, { label: tab === "returned" ? "Refund" : "They cost you", value: formatRupees(sum(rest, (l) => l.amount)) }]} />
          <p className="bank__small">{tab === "returned" ? "Given back to the agency before the draw. Prizes on them are the agency's." : "Not sold and not given back. You paid for them, and any prize on them is yours."}</p>
          {rest.length ? <ul className="sl-list">{rest.map((l) => <li key={l.key}><LineRow title={l.bundle.series} nums={l.nums} sub={`${drawOf(l.bundle)} · ${plural(l.tickets)}`} amount={formatRupees(l.amount)} tag={tab === "kept" ? undefined : l.bundle.paid === "credit" ? "Off your credit" : l.bundle.refundReceived ? "Received" : "Not received"} due={tab === "returned" && l.bundle.paid === "now" && !l.bundle.refundReceived} onOpen={() => openBundle(l.bundle.id)} /></li>)}</ul> : <None>None for these dates.</None>}
        </>
      )}
    </section>
  );
}

function PrizeRow({ p }: { p: PrizeLine }) {
  return (
    <li className="bank-win" data-testid="prize">
      <div>
        <b>{p.number} <span>{p.tierLabel}</span></b>
        <small>{drawOf(p.bundle)} · {plural(p.tickets)}</small>
        {p.part === "sold" ? (
          <><small>Sold to {p.sale?.who ?? "unknown customer"} · {(p.sale?.due ?? 0) > 0 ? <em>on credit</em> : "paid"}</small>
            <small>Seller prize {formatRupees(p.seller)}{p.cash ? ` + ${formatRupees(p.cash)} you paid the customer` : ""}</small></>
        ) : <small>{p.part === "returned" ? "Returned before the draw" : `Ticket prize ${formatRupees(p.prize)} + seller prize ${formatRupees(p.seller)}`}</small>}
      </div>
      <div className="bank-row__end">
        <strong>{p.part === "returned" ? "No prize" : formatRupees(p.claim)}</strong>
        {p.part === "returned" ? null : <small data-due={!p.collected || undefined}>{p.collected ? "Collected" : p.due < p.claim ? `${formatRupees(p.due)} to come` : "Not collected"}</small>}
      </div>
    </li>
  );
}

export function PrizesDesk({ v, today, inPeriod, sold }: DeskProps) {
  const tab = v.tab === "unsold" ? "unsold" : "sold";
  const state = v.part ?? "all";
  const all = prizeLines(inPeriod, sold).filter((p) => (tab === "sold") === (p.part === "sold"));
  const list = all.filter((p) => state === "all" || (p.part !== "returned" && p.collected === (state === "yes")));
  const ask = inPeriod.filter((r) => r.firstToConfirm);
  return (
    <section className="bank" data-testid="desk-prizes">
      <DeskHead title="Prize money">Written by your Prizes page: what your winning tickets brought, and whether it came in.</DeskHead>
      <PeriodBar v={v} today={today} />
      <Tabs label="Which tickets" value={tab} items={[["sold", "On sold tickets"], ["unsold", "On unsold tickets"]]} onPick={(x) => v.set({ tab: x === "sold" ? null : x, part: null })} />
      <Figures items={[{ label: "Collected", value: formatRupees(sum(all, (p) => (p.claim - p.due))), id: "prize-in" }, { label: "Not collected", value: formatRupees(sum(all, (p) => (p.due))), id: "prize-due" }]} />
      <div className="bank-note">
        <p>What the agency owes you: your seller prize, and the prize money you paid customers yourself.</p>
        <Link className="btn" to="/premium/prizes">Open Prizes</Link>
      </div>
      {ask.map((r) => <Link key={r.bundle.id} className="bank-ask" to="/premium/prizes">{askText(r)} <b>Answer</b></Link>)}
      <Chips label="Collected or not" value={state} items={[["all", "All"], ["no", "Not collected"], ["yes", "Collected"]]} onPick={(x) => v.set({ part: x === "all" ? null : x })} />
      <p className="bank__small">{tab === "sold" ? "The seller prize is yours. The ticket prize is your customer's, unless you paid it to them." : "Kept tickets bring you both prizes. Returned tickets bring you none."}</p>
      {list.length ? <ul className="sl-list">{list.map((p) => <PrizeRow key={p.key} p={p} />)}</ul> : <None>No winning tickets here for these dates.</None>}
    </section>
  );
}

const UNITS: [string, string][] = [["draw", "Draw"], ["day", "Day"], ["week", "Week"], ["month", "Month"], ["all", "90 days"]];
export function ProfitDesk({ v, now, today, rows }: DeskProps) {
  const [more, setMore] = useState(1);
  const tab = UNITS.some(([x]) => x === v.tab) ? (v.tab as string) : "draw";
  const drawn = rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now && r.bundle.date > addDays(today, -SELLER_KEEP_DAYS));
  const unit: ProfitUnit = tab === "all" ? "week" : (tab as ProfitUnit);
  const list = profitRows(drawn, unit);
  const t = shopTotals(drawn);
  const points = [...list].reverse().reduce<{ key: string; label: string; amount: number; total: number }[]>((a, x) => [...a, { key: x.key, label: x.label, amount: x.t.profit, total: round2((a.at(-1)?.total ?? 0) + x.t.profit) }], []);
  const waiting = new Set(drawn.filter((r) => r.status === "waiting").map((r) => `${r.bundle.date}|${r.bundle.slot}`));
  return (
    <section className="bank" data-testid="desk-profit">
      <DeskHead title="Profit and loss">Draws already held, over the last 90 days.</DeskHead>
      <Tabs label="Add up by" value={tab} items={UNITS} onPick={(x) => { setMore(1); v.set({ tab: x }); }} />
      <p className="sl-credit-total"><span className="sl-total__label">{t.profit < 0 ? "Loss" : "Profit"} over 90 days</span><b className={toneOf(t.profit)} data-testid="pl-total">{plusMinus(t.profit)}</b></p>
      {points.length > 1 ? <ProfitLine key={unit} points={points} unit={unit} table={false} /> : null}
      {tab === "all" ? <Statement t={t} /> : list.length ? (
        <>
          {list.slice(0, more * 14).map((x) => (
            <details key={x.key} className="bank-draw" data-testid="pl-row">
              <summary><span><b>{x.label}</b><small>{plural(x.t.sold)} sold</small></span>{waiting.has(x.key) ? <em>Waiting for the result</em> : <strong className={toneOf(x.t.profit)}>{plusMinus(x.t.profit)}</strong>}<IconChevronDown aria-hidden="true" /></summary>
              <Statement t={x.t} />
            </details>
          ))}
          {list.length > more * 14 ? <button type="button" className="btn bank-more" onClick={() => setMore(more + 1)}>Show older</button> : null}
        </>
      ) : <None>Your first profit shows here after a draw.</None>}
    </section>
  );
}

export function DuesDesk({ v, now, ledger }: DeskProps) {
  const kind = v.tab === "agencies" ? "supplier" : "customer";
  const list = balances(ledger.credit, ledger.bundles).filter((p) => p.kind === kind);
  const owed = creditTotals(ledger, now);
  const open = list.find((p) => p.party.toLowerCase() === v.who?.toLowerCase());
  return (
    <section className="bank" data-testid="desk-dues">
      <DeskHead title="Dues">Money still to come in, and still to go out.</DeskHead>
      <Tabs label="Whose dues" value={kind === "customer" ? "customers" : "agencies"} items={[["customers", "Customers"], ["agencies", "Agencies"]]} onPick={(x) => v.set({ tab: x === "customers" ? null : x })} />
      <Figures items={kind === "customer" ? [{ label: "They owe you", value: formatRupees(owed.customers), id: "dues-total" }] : [{ label: "You owe", value: formatRupees(owed.agencies), id: "dues-total" }, { label: "Refunds due to you", value: formatRupees(owed.refunds) }]} />
      {list.length ? (
        <ul className="sl-list">{list.map((p) => <li key={p.party}><PartyRow name={p.party} sub={`${formatRupees(p.given)} on credit · ${formatRupees(p.paid)} paid${p.refunds ? ` · ${formatRupees(p.refunds)} returned` : ""}`} amount={Math.abs(p.balance)} due={0} dueText="" onOpen={() => v.set({ who: p.party }, true)} />{p.balance < 0 ? <p className="bank__small">This is due to you.</p> : null}</li>)}</ul>
      ) : <None>{kind === "customer" ? "No customer owes you anything." : "You owe no agency anything."}</None>}
      <div className="bank-note"><p>Write payments on your Credit page. They are added here.</p><Link className="btn" to="/premium/credit">Open Credit</Link></div>
      {open ? <PartySheet p={open} ledger={ledger} onClose={() => v.set({ who: null })} /> : null}
    </section>
  );
}

const SAVED: Record<Saved, string> = {
  saved: "Saved. Look in your phone's downloads.",
  declined: "Not saved. Tap Download again when you want it.",
  failed: "This browser could not save the file. Open the app in Chrome and try again."
};
const sizeOf = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
export function ExportDesk({ v, now, today, rows, ledger, batches, shop }: DeskProps) {
  const [which, setWhich] = useState<Report[]>(REPORTS.filter((r) => r.id !== "edits").map((r) => r.id));
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<{ name: string; kind: string; about: string; blob: Blob }[]>([]);
  const picked = REPORTS.map((r) => r.id).filter((r) => which.includes(r));
  const tables = () => reportTables(picked, { rows, ledger, batches, first: v.first, last: v.last, now });
  const name = `shop-ledger-${v.first}-to-${v.last < today || v.span !== "all" ? v.last : today}`;
  const make = async (kind: "PDF" | "CSV") => {
    setBusy(true);
    setNote(`Making the ${kind}…`);
    try {
      const blob = kind === "PDF" ? await tablesPdf(shop, `Shop ledger · ${v.when}`, tables()) : new Blob([tablesCsv(tables())], { type: "text/csv;charset=utf-8" });
      setFiles((had) => [{ name: `${name}.${kind.toLowerCase()}`, kind, about: `${v.when}, ${picked.length} ${picked.length === 1 ? "part" : "parts"}`, blob }, ...had.filter((f) => f.kind !== kind)]);
      setNote(`Your ${kind} is ready below. Tap Download to keep it.`);
    } catch {
      setNote(`The ${kind} could not be made on this phone.`);
    } finally {
      setBusy(false);
    }
  };
  const get = async (f: (typeof files)[number]) => setNote(SAVED[await saveFile(f.name, f.blob)]);
  return (
    <section className="bank" data-testid="desk-export">
      <DeskHead title="Export">Save your book as a file to keep, print or send.</DeskHead>
      <PeriodBar v={v} today={today} />
      <fieldset className="bank-picks">
        <legend>What to put in</legend>
        {REPORTS.map((r) => <label key={r.id}><input type="checkbox" checked={which.includes(r.id)} onChange={(e) => setWhich(e.target.checked ? [...which, r.id] : which.filter((x) => x !== r.id))} /><span>{r.label}</span></label>)}
      </fieldset>
      <div className="bank-do__main">
        <button type="button" className="btn btn--primary" disabled={!which.length || busy} onClick={() => void make("PDF")} data-testid="make-pdf">Create PDF</button>
        <button type="button" className="btn" disabled={!which.length || busy} onClick={() => void make("CSV")} data-testid="make-csv">Create CSV</button>
      </div>
      {note ? <p className="bank-warn" role="status">{note}</p> : null}
      {files.length ? (
        <ul className="bank-files" aria-label="Your files">
          {files.map((f) => <li key={f.kind} data-testid="export-file"><i aria-hidden="true">{f.kind}</i><span><b>{f.name}</b><small>{f.about}, {sizeOf(f.blob.size)}</small></span><button type="button" className="btn btn--primary" onClick={() => void get(f)} aria-label={`Download ${f.kind}`}>Download</button></li>)}
        </ul>
      ) : null}
      <p className="bank__small">PDF is for reading and printing. CSV opens in Excel or Google Sheets. The file has your customers' names in it, so share it with care.</p>
    </section>
  );
}

const ANSWER = { waiting: "Waiting for the admin", approved: "Approved", declined: "Not approved" } as const;
export function EditsDesk({ ledger }: DeskProps) {
  const [more, setMore] = useState(1);
  const all = ledger.history;
  return (
    <>
      {ledger.requests.length ? (
        <section className="bank" aria-labelledby="ed-asks">
          <h2 id="ed-asks">Sent to the admin</h2>
          <ul className="bank-asks">
            {ledger.requests.slice(0, 20).map((r) => (
              <li key={r.id} data-testid="change-request" data-status={r.status}>
                <p><strong>{ANSWER[r.status]}</strong>{r.status === "waiting" ? <button type="button" className="sl-link" onClick={() => takeBack(r.id)}>Take back</button> : null}</p>
                <Trail edits={r.edits} label />
                {r.reason ? <p className="bank__small">Admin: {r.reason}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="bank" data-testid="desk-edits">
        <DeskHead title="Edit history">Every correction, with what it was before. Nothing here can be changed or deleted.</DeskHead>
        {all.length ? <Trail edits={all.slice(0, more * 25)} label /> : <None>No corrections yet.</None>}
        {all.length > more * 25 ? <button type="button" className="btn bank-more" onClick={() => setMore(more + 1)}>Show older</button> : null}
      </section>
    </>
  );
}

/** The front desk: what needs doing, and the key figure from each desk. */
export function NextReturns({ rows, now }: { rows: BundleOutcome[]; now: number }) {
  const coming = rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) > now).sort((a, b) => drawInstant(a.bundle.date, a.bundle.slot) - drawInstant(b.bundle.date, b.bundle.slot));
  const next = coming[0]?.bundle;
  if (!next) return null;
  const due = coming.filter((r) => r.bundle.date === next.date && r.bundle.slot === next.slot);
  const mins = Math.max(1, Math.ceil((drawInstant(next.date, next.slot) - now) / 60_000));
  const left = mins >= 2880 ? `${Math.floor(mins / 1440)} days` : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
  return (
    <section className="bank bank-due" aria-labelledby="sl-due-title" data-testid="sl-due">
      <p className="bank-due__when">{drawOf(next)}<b>{left} left</b></p>
      <h2 id="sl-due-title">Return what you can't sell</h2>
      <p>{plural(sum(due, (r) => r.tickets - r.returned))} for this draw. What you give back before it is refunded.</p>
      <Link className="btn" to="/premium/tickets">Open Tickets</Link>
    </section>
  );
}
