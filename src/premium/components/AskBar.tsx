import { useState } from "react";
import { IconClose, IconPhone } from "../../components/icons";
import { askText, MAX_WAITING, pad5, WANTS, type Ask, type Want } from "../asks";

/** The foot of a shop's pop-up once a number is picked: a ready question, then the shop's answer. */
export function AskBar({ shopName, series, n, ask, reply, full, onSend, onCall, onClose }: {
  shopName: string; series: string; n: number; ask: Ask | undefined; reply: "yes" | "no" | undefined;
  /** Too many questions are still waiting for this shop. */
  full: boolean; onSend: (w: Want) => void; onCall: () => void; onClose: () => void;
}) {
  const [want, setWant] = useState<Want>("have");
  const what = `${series} ${pad5(n)}`;
  return (
    <div className="askbar" data-testid="askbar">
      <div className="askbar__top"><b>{ask ? shopName : `Ask about ${what}`}</b><button type="button" aria-label="Close the question" onClick={onClose}><IconClose /></button></div>
      {ask ? (
        <>
          <p className="bubble">{askText(ask)}</p>
          <div role="status" style={{ display: "grid" }}>
            {reply ? <p className="bubble bubble--shop" data-no={reply === "no" || undefined}>{reply === "yes" ? (ask.want === "keep" ? `Yes, we'll keep ${what} for you.` : `Yes, ${what} is available.`) : (ask.want === "keep" ? `Sorry, we can't keep ${what}.` : `Sorry, ${what} is gone.`)}</p>
              : <p className="bubble bubble--shop bubble__dots"><span className="visually-hidden">Waiting for the shop to answer</span><i /><i /><i /></p>}
          </div>
          {reply === "yes" ? <button type="button" className="btn btn--primary" onClick={onCall} data-testid="call-shop"><IconPhone aria-hidden="true" /> Call the seller</button> : null}
          {reply === "no" ? <p>Pick another number to ask about.</p> : null}
          {!reply ? <p>You can call once the seller says yes.</p> : null}
        </>
      ) : full ? <p>You have {MAX_WAITING} questions waiting here. You can ask again when the seller answers.</p> : (
        <>
          <div className="askbar__wants" role="group" aria-label="Your question">
            {(["have", "keep"] as const).map((w) => <button key={w} type="button" aria-pressed={want === w} onClick={() => setWant(w)}>{WANTS[w](what)}</button>)}
          </div>
          <button type="button" className="btn btn--primary" onClick={() => onSend(want)} data-testid="ask-send">Send to the seller</button>
        </>
      )}
    </div>
  );
}
