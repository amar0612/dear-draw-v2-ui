import { useState } from "react";
import { IconPhone } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { clearCallRequest, usePremium, type CallRequest } from "../store";
import { CallSheet } from "./CallSheet";

const ago = (ms: number) => {
  const m = Math.floor(ms / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
};

/** Customers who asked the seller's shop to call them back. Their numbers are never shown. */
export function CallRequests() {
  const { calls } = usePremium();
  const now = useNow(30_000).getTime();
  const [calling, setCalling] = useState<CallRequest | null>(null);
  const mine = (calls ?? []).filter((c) => c.shopId === "own");
  return (
    <section className="card hud" id="desk-sec-calls" data-jump aria-labelledby="calls-title" data-testid="call-requests">
      <p className="hud-label">Calls</p>
      <div className="card__head">
        <h2 className="card__title" id="calls-title">Customers asking for a call</h2>
        <span className="card__meta">You call back in the app. Neither side sees the other's number.</span>
      </div>
      {mine.length ? null : <p className="sec-hint">No one is waiting. When a customer asks for a call, it shows here.</p>}
      <ul className="call-list" hidden={!mine.length}>
        {mine.map((c) => (
          <li key={c.id} className="call-list__row">
            <span>
              <strong>A customer nearby</strong>
              <span className="card__meta"> · {ago(now - c.at)}</span>
            </span>
            <span className="call-list__actions">
              <button type="button" className="btn btn--primary" onClick={() => setCalling(c)}>
                <IconPhone aria-hidden="true" /> Call back
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => clearCallRequest(c.id)}>Done</button>
            </span>
          </li>
        ))}
      </ul>
      {calling ? (
        <CallSheet name="Customer" subtitle="Asked for a call back" onClose={() => { clearCallRequest(calling.id); setCalling(null); }} />
      ) : null}
    </section>
  );
}
