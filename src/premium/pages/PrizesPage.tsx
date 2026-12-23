import { useState } from "react";
import { Link } from "react-router";
import { IconCheck } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { formatRupees, round2 } from "../../ledger/domain";
import { plural, prizeLines, type PrizeLine } from "../../seller/book";
import { Guard } from "../../seller/desks/Guard";
import { PrizesSheet } from "../../seller/desks/sheets";
import { askText, drawOf, editCollected, editFirst } from "../../seller/edits";
import { useBook } from "../../seller/useBook";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import type { DrawSlot } from "../receipt";
import "../desk/paper.css";
import "../desk/prizes.css";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };
const PAGE = 20;
const sum = (xs: PrizeLine[]) => round2(xs.reduce((s, p) => s + p.total, 0));

/** Every winning ticket of the shop, found by itself after each draw. What is collected here is written in the ledger. */
export function PrizesPage() {
  const now = useNow(60_000).getTime();
  const { ledger, rows, sold, loading, error } = useBook(now);
  const [show, setShow] = useState<"due" | "in">("due");
  const [more, setMore] = useState(1);
  const [rates, setRates] = useState(false);
  const all = prizeLines(rows, sold, ledger.sellerPrizes).filter((p) => p.part !== "returned");
  const due = all.filter((p) => !p.collected);
  const got = all.filter((p) => p.collected);
  const list = show === "due" ? due : got;
  const asks = rows.filter((r) => r.firstToConfirm);
  const unset = !Object.keys(ledger.sellerPrizes).length;

  return (
    <Guard>
      <div className="premium-page desk wins">
        <DashboardTabs side="seller" />
        <section className="wins__top" aria-labelledby="wins-title">
          <svg viewBox="0 0 220 110" aria-hidden="true">
            {[20, 48, 76, 104, 132, 160].map((a) => <path key={a} d="M110 96V-14" stroke="#ffe3a1" strokeWidth="9" opacity="0.13" transform={`rotate(${a - 90} 110 96)`} />)}
            <path d="M82 22h56v26a28 28 0 0 1-56 0z" fill="#e2b04a" /><path d="M82 22h18v44a28 28 0 0 1-18-18z" fill="#ffd97c" />
            <path d="M82 30H66c0 16 6 24 19 25M138 30h16c0 16-6 24-19 25" fill="none" stroke="#e2b04a" strokeWidth="6" />
            <path d="M105 74h10v14h-10z" fill="#c08d2c" /><path d="M88 88h44v10H88z" fill="#ffd97c" /><path d="M76 18h68v7H76z" fill="#ffe9b0" />
            <path d="m110 33 4 8 9 1.300-6.500 6.300 1.500 9-8-4.300-8 4.300 1.500-9-6.500-6.300 9-1.300z" fill="#7a1f2b" />
          </svg>
          <h1 id="wins-title">Your prizes</h1>
          <dl>
            <div><dt>To collect</dt><dd data-testid="wins-due">{formatRupees(sum(due))}</dd></div>
            <div><dt>Collected</dt><dd data-testid="wins-in">{formatRupees(sum(got))}</dd></div>
          </dl>
        </section>

        {asks.map((r) => (
          <section key={r.bundle.id} className="paper wins__ask" data-testid="wins-ask">
            <h2>{askText(r)}</h2>
            <p>The number matches one of your bundles. Look at the series on the ticket.</p>
            <div>
              <button type="button" className="btn btn--primary" onClick={() => editFirst(r.bundle, { held: true, unsold: false }).apply()}>Yes, sold it</button>
              <button type="button" className="btn" onClick={() => editFirst(r.bundle, { held: true, unsold: true }).apply()}>Yes, kept it</button>
              <button type="button" className="btn" onClick={() => editFirst(r.bundle, { held: true, unsold: false, returned: true }).apply()}>Yes, returned it</button>
              <button type="button" className="btn" onClick={() => editFirst(r.bundle, { held: false, unsold: false }).apply()}>No</button>
            </div>
          </section>
        ))}

        <section className="paper wins__rates">
          <p>{unset ? "Set what the agency pays you when a ticket you sold wins." : ledger.samplePrizes ? "Seller prizes are sample amounts for now. Put in your own." : "Worked out with the seller prizes you set."}</p>
          <button type="button" className="btn" onClick={() => setRates(true)} data-testid="open-rates">Seller prizes</button>
        </section>

        <div className="wins__tabs" role="group" aria-label="Which prizes">
          {([["due", "To collect", due.length], ["in", "Collected", got.length]] as const).map(([id, label, n]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => { setShow(id); setMore(1); }}>{label} <span>{n}</span></button>)}
        </div>
        {error ? <p className="field__error">Results could not be loaded. Trying again.</p> : null}
        {list.length ? (
          <ul className="wins__list">
            {list.slice(0, more * PAGE).map((p) => (
              <li key={p.key} data-tone={TONE[p.bundle.slot]} data-testid="win">
                <div className="wins__num"><small>{p.tierLabel}</small><b>{p.number}</b><small>{drawOf(p.bundle).replace("Dear ", "")}</small></div>
                <div className="wins__money">
                  <strong>{p.seller === null && p.part === "sold" ? "Not set" : formatRupees(p.total)}</strong>
                  <p>{plural(p.tickets)}, {p.part === "sold" ? `sold to ${p.sale?.who ?? "unknown customer"}` : "kept by you"}</p>
                  {p.part === "kept" ? <p>Ticket prize {formatRupees(p.prize)}{p.seller ? ` + seller prize ${formatRupees(p.seller)}` : ""}</p> : null}
                </div>
                {p.total > 0 ? <button type="button" aria-pressed={p.collected} aria-label={`${p.number} ${p.tierLabel} collected`} onClick={() => editCollected(p.bundle, p, p.part as "sold" | "kept", !p.collected).apply()}><i aria-hidden="true">{p.collected ? <IconCheck /> : null}</i>{p.collected ? "Collected" : "I got this money"}</button> : null}
              </li>
            ))}
          </ul>
        ) : <p className="wins__none">{loading ? "Checking results…" : show === "in" ? "Prize money you collect is listed here." : "No prize money waiting. Winning tickets show here by themselves after a draw."}</p>}
        {list.length > more * PAGE ? <button type="button" className="btn wins__more" onClick={() => setMore(more + 1)}>Show {Math.min(PAGE, list.length - more * PAGE)} more</button> : null}
        <p className="card__meta wins__foot">Matched by digits. Always check the ticket with the official result. Returned tickets have no prize for you. All of this goes into your <Link to="/premium/shop-ledger/prizes">ledger</Link>.</p>
        <DemoNotice />
        {rates ? <PrizesSheet ledger={ledger} onClose={() => setRates(false)} /> : null}
      </div>
    </Guard>
  );
}
