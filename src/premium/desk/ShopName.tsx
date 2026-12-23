import { useEffect, useRef, useState } from "react";
import { useApiRuntime } from "../../api/context";
import { IconHourglass, IconPencil } from "../../components/icons";
import { Sheet } from "../components/Sheet";
import type { SellerProfile } from "../store";
import { answerNameRequest, cancelNameRequest, cleanName, submitShopName } from "./shopName";

/** The pencil beside the shop's name, or a note while the admin has yet to answer. */
export function RenameButton({ seller, onClick }: { seller: SellerProfile; onClick: () => void }) {
  const waiting = seller.nameRequest?.status === "waiting";
  return (
    <button type="button" className="rename" data-waiting={waiting || undefined} onClick={onClick} aria-label={waiting ? "Name change waiting for admin" : "Change shop name"} data-testid="rename">
      {waiting ? <IconHourglass aria-hidden="true" /> : <IconPencil aria-hidden="true" />}
    </button>
  );
}

const Board = ({ name, old }: { name: string; old?: boolean }) => <span className={`name-board${old ? " is-old" : ""}`}>{name}</span>;

/** Naming the shop: free the first time, then only by asking the admin. */
export function ShopNameSheet({ seller, onClose }: { seller: SellerProfile; onClose: () => void }) {
  const { mode } = useApiRuntime();
  const current = seller.name.trim();
  const request = seller.nameRequest ?? null;
  const waiting = request?.status === "waiting";
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);

  return (
    <Sheet title={waiting ? "Waiting for the admin" : current ? "Change your shop name" : "Name your shop"} onClose={onClose} top testId="name-sheet">
      {waiting ? (
        <div className="name-form paper">
          <Board name={current} old /><span className="name-form__arrow" aria-hidden="true">↓</span><Board name={request.name} />
          <p role="status">Customers keep seeing <strong>{current}</strong> until the admin says yes.</p>
          <button type="button" className="btn" onClick={cancelNameRequest}>Cancel my request</button>
          {mode === "mock" ? (
            <div className="name-form__admin" role="group" aria-label="Practice: answer as the admin">
              <p><strong>Practice only.</strong> Answer as the admin to see what happens:</p>
              <button type="button" className="btn btn--primary" onClick={() => { answerNameRequest(true); onClose(); }}>Approve</button>
              <button type="button" className="btn" onClick={() => answerNameRequest(false)}>Decline</button>
            </div>
          ) : null}
        </div>
      ) : (
        <form className="name-form paper" noValidate onSubmit={(e) => {
          e.preventDefault();
          const problem = submitShopName(name);
          setErr(problem);
          if (problem) input.current?.focus();
          else if (current) setName("");
          else onClose();
        }}>
          <Board name={cleanName(name) || current || "Your shop"} />
          {request?.status === "declined" ? <p className="field__error" role="status">The admin declined “{request.name}”. You can ask for a different name.</p> : null}
          <label className="field">
            <span className="field__label">{current ? "New name" : "Shop name"}</span>
            <input ref={input} className="input" maxLength={40} placeholder="e.g. Lucky Centre" value={name} onChange={(e) => { setName(e.target.value); setErr(null); }} data-testid="shop-name" />
          </label>
          {err ? <p className="field__error" role="alert">{err}</p> : null}
          <button type="submit" className="btn btn--primary">{current ? "Ask the admin" : "Save name"}</button>
          <p className="name-form__note">{current ? "The name changes only after the admin approves it." : "Check the spelling. Later changes need the admin's approval."}</p>
        </form>
      )}
    </Sheet>
  );
}
