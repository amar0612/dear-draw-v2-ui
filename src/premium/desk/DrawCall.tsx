import { useLocation, useNavigate } from "react-router";
import { bundleOutcome, shopTotals } from "../../seller/domain";
import { plural } from "../../seller/book";
import { useShopLedger } from "../../seller/store";
import { Sheet } from "../components/Sheet";
import { SLOT_LABEL } from "../receipt";
import { markDrawSeen, useDrawCall } from "./drawSeen";
import "./paper.css";
import "./today.css";

/** After a draw, and after each sign-in, the day's summary comes to the seller once, on whichever of their pages they are. */
export function DrawCall({ now }: { now: number }) {
  const { bundles } = useShopLedger();
  const { pathname } = useLocation();
  const go = useNavigate();
  const over = useDrawCall(bundles, now);
  const last = over[0];
  if (!last || pathname === "/premium/today") return null;
  const key = `${last.date}|${last.slot}`;
  const t = shopTotals(over.filter((b) => b.slot === last.slot).map((b) => bundleOutcome(b, undefined)));
  const close = () => markDrawSeen(key);
  return (
    <Sheet title={`${SLOT_LABEL[last.slot]} is over`} eyebrow="Today's summary" onClose={close} testId="draw-call" foot={<button type="button" className="btn btn--primary" onClick={() => { close(); void go(`/premium/today?draw=${last.slot}`); }}>Open today's summary</button>}>
      <div className="paper call">
        <dl className="day__figs">
          <div data-state="sold"><dt>Sold</dt><dd>{t.sold.toLocaleString("en-IN")}</dd></div>
          <div data-state="returned"><dt>Returned</dt><dd>{t.returned.toLocaleString("en-IN")}</dd></div>
          <div data-state="kept"><dt>Kept</dt><dd>{t.unsold.toLocaleString("en-IN")}</dd></div>
        </dl>
        <p>Look over your {plural(t.tickets)}. You can put mistakes right until 11:59 tonight. Then the day is locked in your ledger.</p>
      </div>
    </Sheet>
  );
}
