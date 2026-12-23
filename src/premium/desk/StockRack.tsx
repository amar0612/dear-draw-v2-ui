import { useState } from "react";
import { IconChevronDown, IconTrash } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { availableIn } from "../availability";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { batchCount, SLOT_LABEL, type DrawSlot, type StockBatch } from "../receipt";
import { premiumStore } from "../store";

const pad = (n: number) => String(n).padStart(5, "0");
const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };

const patch = (id: string, fn: (b: StockBatch) => StockBatch[]) =>
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: s.seller.batches.flatMap((b) => (b.id === id ? fn(b) : [b])) } }));

function BundleCard({ b }: { b: StockBatch }) {
  const [open, setOpen] = useState(false);
  const all = batchCount(b);
  const left = availableIn(b).length;
  const sold = new Set(b.sold);
  return (
    <li className="bundle" data-testid="stock-item">
      <button type="button" className="bundle__face" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="bundle__series"><small>Series</small>{b.series}</span>
        <span className="bundle__main">
          <b>{pad(b.from)}{b.to > b.from ? <> <i>to</i> {pad(b.to)}</> : null}</b>
          <span className="meter" aria-hidden="true"><i style={{ width: `${((all - left) / all) * 100}%` }} /></span>
          <small>{left ? `${left} of ${all} left` : "All sold"} · {b.perNumber} series each</small>
        </span>
        <IconChevronDown aria-hidden="true" />
      </button>
      {open ? (
        <div className="bundle__nums">
          <p>Tap a number when it sells out. Tap again to undo.</p>
          <div>
            {Array.from({ length: all }, (_, i) => b.from + i).map((n) => (
              <button key={n} type="button" aria-pressed={sold.has(n)} onClick={() => {
                haptic(sold.has(n) ? HAPTIC_TAP : HAPTIC_SOLD);
                patch(b.id, (x) => [{ ...x, sold: sold.has(n) ? x.sold.filter((k) => k !== n) : [...x.sold, n] }]);
              }}>{pad(n)}</button>
            ))}
          </div>
          <button type="button" className="btn btn--ghost" aria-label={`Delete ${b.series} ${b.from}`} onClick={() => patch(b.id, () => [])}><IconTrash aria-hidden="true" /> Remove this bundle</button>
        </div>
      ) : null}
    </li>
  );
}

/** Stock grouped by draw, each batch as a bundle of tickets that empties as numbers sell. */
export function StockRack({ groups }: { groups: [string, StockBatch[]][] }) {
  return groups.map(([k, bs]) => {
    const [date = "", s = "1pm"] = k.split("|");
    const slot = s as DrawSlot;
    return (
      <div key={k} className="rack" data-tone={TONE[slot]}>
        <h3>{SLOT_LABEL[slot]} <span>{formatDrawDate(date, "short")}</span></h3>
        <ul>{bs.map((b) => <BundleCard key={b.id} b={b} />)}</ul>
      </div>
    );
  });
}
