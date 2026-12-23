import { Link } from "react-router";
import type { Result } from "../../api/types";
import { IconChevronRight, IconCrown, IconMoon, IconSun, IconSunset } from "../../components/icons";
import { headlineTier } from "../../domain/drawView";
import { bundleWins, drawIdOfBundle, pad5, returnedMap } from "../../seller/domain";
import { useShopResults } from "../../seller/useShopResults";
import { addDays, drawInstant, istDate, SLOTS, untilDraw } from "../draws";
import { SLOT_LABEL, type DrawSlot, type StockBatch } from "../receipt";
import { countStock } from "../stock";

const LOOK: Record<DrawSlot, { tone: string; Icon: typeof IconSun }> = { "1pm": { tone: "sun", Icon: IconSun }, "6pm": { tone: "dusk", Icon: IconSunset }, "8pm": { tone: "night", Icon: IconMoon } };

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Numbers in these bundles that are on the result, compared by digits as the shop ledger does. */
function winners(bs: StockBatch[], r: Result): { number: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const b of bs) {
    const { wins, firstToConfirm } = bundleWins({ from: b.from, to: b.to, perNumber: b.perNumber, unsold: {}, returned: returnedMap(b) }, r);
    for (const w of wins) if (w.sold + w.unsold > 0 && !seen.has(w.number)) seen.set(w.number, w.tierLabel);
    if (firstToConfirm) seen.set(firstToConfirm.number, "1st prize digits, check the series");
  }
  return [...seen].map(([number, label]) => ({ number: pad5(Number(number)), label }));
}

function Row({ slot, date, now, batches, result, onAdd }: { slot: DrawSlot; date: string; now: number; batches: StockBatch[]; result: Result | undefined; onAdd: () => void }) {
  const { tone, Icon } = LOOK[slot];
  const at = drawInstant(date, slot);
  const { all, left, held, sold } = countStock(batches);
  const lapsed = batches.reduce((n, b) => n + (b.lapsed ?? 0), 0);
  const unsold = batches.some((b) => b.settled) ? all - sold : 0;
  const top = result ? headlineTier(result)?.entries[0] : undefined;
  const won = result ? winners(batches, result) : [];
  return (
    <li className="feed__row" data-tone={tone} data-done={at <= now || undefined}>
      <span className="feed__dot" aria-hidden="true"><Icon /></span>
      <div className="feed__card">
        <p className="feed__head"><b>{SLOT_LABEL[slot]}</b><span>{at > now ? untilDraw(at - now) : result ? "Result out" : "Waiting for result"}</span></p>
        {at > now ? (
          all ? (
            <>
              <p>{left ? <><strong>{plural(left, "number")}</strong> left to sell</> : <><strong>{held ? "Sold or on hold" : "All sold"}</strong>. Customers see you as out of stock for this draw.</>}</p>
              <span className="meter" aria-hidden="true"><i style={{ width: `${(sold / all) * 100}%` }} /><i data-part="hold" style={{ width: `${(held / all) * 100}%` }} /></span>
              <small>{sold} of {all} sold{held ? ` · ${held} on hold` : ""}</small>
            </>
          ) : <button type="button" className="feed__add" onClick={onAdd}>Add tickets for this draw</button>
        ) : result ? (
          <>
            {top ? <p className="feed__first"><IconCrown aria-hidden="true" /> 1st prize <strong>{top}</strong></p> : null}
            {won.length ? (
              <div className="feed__won">
                <p><strong>{plural(won.length, "winning number")}</strong> from your shop</p>
                <ul>{won.slice(0, 6).map((w) => <li key={w.number}><b>{w.number}</b> {w.label}</li>)}</ul>
                {won.length > 6 ? <small>and {won.length - 6} more</small> : null}
                <p><Link to="/premium/prizes">See your prize money</Link></p>
              </div>
            ) : all ? <p>None of your numbers are on this result.</p> : null}
            <Link to={`/draws/${encodeURIComponent(result.draw_id)}`}>See full result <IconChevronRight aria-hidden="true" /></Link>
          </>
        ) : <p>It appears here as soon as it is published.</p>}
        {unsold ? <p className="feed__unsold">{plural(unsold, "number")} not sold{lapsed ? ` (${lapsed} on hold)` : ""}. <Link to="/premium/shop-ledger">See it in your ledger</Link></p> : null}
      </div>
    </li>
  );
}

/** Today at the counter: what is left for each draw, then its result and the seller's own winning numbers. */
export function DayFeed({ batches, now, onAdd }: { batches: StockBatch[]; now: number; onAdd: () => void }) {
  const today = istDate(now);
  const { results, error } = useShopResults([{ date: today }]);
  const next = batches.filter((b) => b.drawDate === addDays(today, 1));
  const { left } = countStock(next);
  return (
    <section className="feed" id="desk-sec-feed" aria-labelledby="feed-title" data-testid="day-feed">
      <h2 id="feed-title">Today at your counter</h2>
      {error ? <p className="field__error">Results could not be loaded. Trying again.</p> : null}
      <ol>
        {SLOTS.map((slot) => <Row key={slot} slot={slot} date={today} now={now} batches={batches.filter((b) => b.slot === slot && b.drawDate === today)} result={results.get(drawIdOfBundle({ slot, date: today }))} onAdd={onAdd} />)}
        <li className="feed__row" data-tone="next">
          <span className="feed__dot" aria-hidden="true"><IconChevronRight /></span>
          <div className="feed__card">
            <p className="feed__head"><b>Tomorrow</b></p>
            {next.length ? <p><strong>{plural(left, "number")}</strong> ready to sell</p> : <button type="button" className="feed__add" onClick={onAdd}>Add tomorrow's tickets</button>}
          </div>
        </li>
      </ol>
      <p className="feed__note">Winning numbers are matched by digits. Always confirm with the official result.</p>
    </section>
  );
}
