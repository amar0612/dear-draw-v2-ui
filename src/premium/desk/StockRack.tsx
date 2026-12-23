import { useState } from "react";
import { IconChevronDown, IconTrash } from "../../components/icons";
import { batchCount, type StockBatch } from "../receipt";
import { countStock, giveBack, heldIn, isPast, returnedIn } from "../stock";
import { premiumStore } from "../store";
import { NumberSheet, NumberTile } from "./NumberTile";

const pad = (n: number) => String(n).padStart(5, "0");

function BundleCard({ b, now }: { b: StockBatch; now: number }) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  const [back, setBack] = useState(false);
  const { all, left, held, sold, back: gone } = countStock([b]);
  const past = isPast(b, now);
  const state = [left ? `${left} of ${all} left` : held ? "None left" : "All sold", held ? `${held} on hold` : "", gone ? `${gone} returned` : "", `${b.perNumber} of each`].filter(Boolean).join(" · ");
  return (
    <li className="bundle" data-testid="stock-item" data-out={!left || undefined}>
      <button type="button" className="bundle__face" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="bundle__series"><small>Series</small>{b.series}</span>
        <span className="bundle__main">
          <b>{pad(b.from)}{b.to > b.from ? <> <i>to</i> {pad(b.to)}</> : null}</b>
          <span className="meter" aria-hidden="true"><i style={{ width: `${(sold / all) * 100}%` }} /><i data-part="hold" style={{ width: `${(held / all) * 100}%` }} /></span>
          <small>{past ? [`${sold} of ${all} sold`, gone ? `${gone} returned` : "", `${all - sold - gone} unsold`].filter(Boolean).join(" · ") : state}</small>
        </span>
        <IconChevronDown aria-hidden="true" />
      </button>
      {open ? (
        <div className="bundle__nums">
          {past ? <p>This draw has happened, so nothing can change here. Unsold tickets are in your Shop ledger.</p> : (
            <>
              <p>Tap the number to mark it <strong>sold</strong>. Tap the dots for <strong>hold</strong>, credit, a row or a return.</p>
              <div className="nums">{Array.from({ length: batchCount(b) }, (_, i) => b.from + i).map((n) => <NumberTile key={n} b={b} n={n} onMore={setMore} />)}</div>
            </>
          )}
          {past || !left ? null : back ? (
            <div className="bundle__sure" role="alert">
              <p>Did you give {left === 1 ? "the 1 number" : `all ${left} numbers`} left here back to the agency? {b.buy?.price ? "Their price is refunded." : ""}</p>
              <button type="button" className="btn btn--primary" onClick={() => { const skip = new Set([...b.sold, ...heldIn(b).map((h) => h.n), ...returnedIn(b)]); giveBack(b.id, Array.from({ length: batchCount(b) }, (_, i) => b.from + i).filter((n) => !skip.has(n))); setBack(false); }}>Yes, returned</button>
              <button type="button" className="btn" onClick={() => setBack(false)}>Not yet</button>
            </div>
          ) : <button type="button" className="btn" onClick={() => setBack(true)} data-testid="return-left">Return the {left} left to the agency</button>}
          {past ? null : sure ? (
            <div className="bundle__sure" role="alert">
              <p>Remove {b.series} {pad(b.from)}{b.to > b.from ? ` to ${pad(b.to)}` : ""}{heldIn(b).length ? ` and its ${heldIn(b).length} on hold` : ""}?</p>
              <button type="button" className="btn" onClick={() => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: s.seller.batches.filter((x) => x.id !== b.id) } }))}>Remove</button>
              <button type="button" className="btn btn--primary" onClick={() => setSure(false)}>Keep it</button>
            </div>
          ) : <button type="button" className="btn btn--ghost" aria-label={`Remove ${b.series} ${pad(b.from)}`} onClick={() => setSure(true)}><IconTrash aria-hidden="true" /> Remove this bundle</button>}
        </div>
      ) : null}
      {more !== null ? <NumberSheet b={b} n={more} onClose={() => setMore(null)} /> : null}
    </li>
  );
}

/** The bundles of one draw, each filling with red as its numbers sell. */
export function StockRack({ batches, now, tone }: { batches: StockBatch[]; now: number; tone: string }) {
  return <div className="rack" data-tone={tone}><ul>{batches.map((b) => <BundleCard key={b.id} b={b} now={now} />)}</ul></div>;
}
