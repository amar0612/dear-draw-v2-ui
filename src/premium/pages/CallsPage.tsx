import { IconCheck } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { usualPrice } from "../../seller/sales";
import { answerAsk, askText, openAsks, pad5, sendAsk, type Ask } from "../asks";
import { availableIn } from "../availability";
import { DashboardTabs } from "../components/DashboardTabs";
import { drawInstant } from "../draws";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { SLOT_LABEL, type StockBatch } from "../receipt";
import { putOnHold } from "../stock";
import { usePremium } from "../store";
import "../components/numbers.css";
import "../desk/desk.css";

const ago = (ms: number) => (ms < 60_000 ? "just now" : ms < 3600_000 ? `${Math.floor(ms / 60_000)} min ago` : `${Math.floor(ms / 3600_000)} h ago`);

function Message({ a, batch, now }: { a: Ask; batch: StockBatch | undefined; now: number }) {
  const free = !!batch && availableIn(batch).includes(a.n);
  const yes = () => {
    haptic(HAPTIC_SOLD);
    if (a.want === "keep" && batch && free) putOnHold(batch.id, a.n, "App customer", usualPrice(batch));
    answerAsk(a.id, "yes");
  };
  return (
    <li className="msg" data-testid="msg">
      <div className="msg__who"><span>A customer nearby</span><span>{SLOT_LABEL[a.slot]}, {formatDrawDate(a.date, "short")} · {ago(now - a.at)}</span></div>
      <p className="bubble">{askText(a)}</p>
      {a.reply ? (
        <p className="msg__note" role="status">{a.reply === "yes" ? <><IconCheck className="inline-icon" aria-hidden="true" /> You said yes. They can call you in the app now.{a.want === "keep" ? " It is on hold for them." : ""}</> : "You said no."}</p>
      ) : (
        <>
          {free ? null : <p className="msg__note">On your Tickets page, {pad5(a.n)} is already sold, on hold or returned.</p>}
          <div className="msg__do">
            <button type="button" onClick={yes}>{a.want === "keep" ? "Yes, keep it" : "Yes, it is"}</button>
            <button type="button" onClick={() => { haptic(HAPTIC_TAP); answerAsk(a.id, "no"); }}>No</button>
          </div>
        </>
      )}
    </li>
  );
}

/** Customers' questions about a number. A yes lets that customer call in the app; no phone number is shared. */
export function CallsPage() {
  const { asks, seller } = usePremium();
  const now = useNow(30_000).getTime();
  const mine = openAsks(asks, now).filter((a) => a.shopId === "own").sort((a, b) => Number(!!a.reply) - Number(!!b.reply) || b.at - a.at);
  const batchOf = (a: Ask) => seller.batches.find((b) => b.slot === a.slot && b.drawDate === a.date && b.series === a.series && a.n >= b.from && a.n <= b.to);
  // For trying it on one phone: a question about the first number still for sale that nobody has asked about.
  const tryOn = seller.batches.filter((b) => drawInstant(b.drawDate, b.slot) > now)
    .flatMap((b) => availableIn(b).filter((n) => !mine.some((a) => a.n === n && a.series === b.series)).slice(0, 1).map((n) => ({ b, n })))[0];
  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <div className="msgs">
        <header><h1>Messages</h1><p>Customers ask about a number. Say yes, and they can call you in the app. Your phone number stays private.</p></header>
        {mine.length ? <ul>{mine.map((a) => <Message key={a.id} a={a} batch={batchOf(a)} now={now} />)}</ul> : null}
        <div className="msgs__empty">
          {mine.length ? null : (
            <>
              <svg viewBox="0 0 140 96" aria-hidden="true"><path d="M8 12h78a10 10 0 0 1 10 10v28a10 10 0 0 1-10 10H34L18 74V60H8A10 10 0 0 1-2 50V22A10 10 0 0 1 8 12z" transform="translate(6 0)" fill="#6d1826" stroke="#d9ab4e" strokeWidth="2.500" /><text x="50" y="43" textAnchor="middle" fill="#ffe3a1" fontSize="19" fontWeight="800" fontFamily="monospace">92451?</text><path d="M84 52h38a10 10 0 0 1 10 10v12a10 10 0 0 1-10 10h-4v10L106 84H84a10 10 0 0 1-10-10V62a10 10 0 0 1 10-10z" fill="#147a3d" stroke="#fff" strokeWidth="2.500" /><path d="M94 68l7 7 12-13" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <p>No questions yet. They come here while your shop is open.</p>
            </>
          )}
          {tryOn ? <button type="button" className="btn" onClick={() => sendAsk({ id: "own", name: seller.name || "Your shop" }, tryOn.b, tryOn.n, mine.length % 2 ? "keep" : "have")} data-testid="ask-sample">Try it with a sample question</button>
            : mine.length ? null : <p className="card__meta">Add tickets first, then you can try a sample question here.</p>}
        </div>
      </div>
    </div>
  );
}
