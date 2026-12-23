import { useState, type ReactNode } from "react";
import { IconAlert } from "../../components/icons";
import { Sheet } from "../../premium/components/Sheet";
import { askAdmin, draftOf, isLocked, type Draft } from "../edits";
import { GuardContext } from "./view";

interface Ask { draft: Draft; locked: boolean; sent?: boolean; done?: () => void }

/**
 * Every change to the book passes here. While its day is open it is shown in
 * full and made only after the seller says they checked it. Once the day is
 * locked, the same sheet sends it to the admin and changes nothing.
 */
export function Guard({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [sure, setSure] = useState(false);
  const [why, setWhy] = useState("");
  const close = () => { setAsk(null); if (ask?.sent) ask.done?.(); };
  const yes = () => {
    if (!ask) return;
    // Midnight may have passed while the sheet was open.
    if (!ask.locked && isLocked(ask.draft.op, Date.now())) { setSure(false); setAsk({ ...ask, locked: true }); return; }
    if (ask.locked) { askAdmin(ask.draft, why); setAsk({ ...ask, sent: true }); return; }
    ask.draft.apply();
    setAsk(null);
    ask.done?.();
  };
  const lines = ask?.draft.edits ?? [];
  return (
    <GuardContext.Provider value={(op, done) => {
      const draft = draftOf(op);
      if (!draft?.edits.length) { done?.(); return; }
      setSure(false);
      setWhy("");
      setAsk({ draft, locked: isLocked(op, Date.now()), ...(done ? { done } : {}) });
    }}>
      {children}
      {ask?.sent ? (
        <Sheet plain title="Sent to the admin" eyebrow={lines[0]?.label} onClose={close} testId="guard-sent">
          <p>Your ledger stays as it is until the admin says yes. You can follow it in the ledger, under Edits.</p>
          <button type="button" className="btn btn--primary" onClick={close}>Done</button>
        </Sheet>
      ) : ask ? (
        <Sheet plain title={ask.locked ? "Ask the admin to change this?" : "Are you sure?"} eyebrow={lines.length > 1 && lines.some((e) => e.label !== lines[0]?.label) ? `${lines.length} changes` : lines[0]?.label} onClose={close} testId="guard">
          <p className="bank-guard"><IconAlert aria-hidden="true" /><span>{ask.locked ? "This day is locked in your ledger, so you can't change it yourself. The admin will see what you ask for and decide." : "Your profit, dues and reports will follow this change. The old version stays in the edit history for good."}</span></p>
          <ul className="bank-diff">
            {lines.slice(0, 12).map((e) => (
              <li key={e.id}><b>{e.field}</b><div><span><small>Now</small><s>{e.from}</s></span><i aria-hidden="true">→</i><span><small>After</small><strong>{e.to}</strong></span></div></li>
            ))}
          </ul>
          {lines.length > 12 ? <p className="bank__small">And {lines.length - 12} more like these.</p> : null}
          {ask.locked ? <label className="field"><span className="field__label">Why? The admin reads this.</span><input className="input" maxLength={120} value={why} onChange={(e) => setWhy(e.target.value)} data-testid="guard-why" /></label> : null}
          <label className="bank-sure"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} data-testid="guard-sure" />I checked this against my paper or cash</label>
          <div className="bank-do__main">
            <button type="button" className="btn" onClick={close}>Keep as it is</button>
            <button type="button" className="btn btn--primary" disabled={!sure} onClick={yes} data-testid="guard-yes">{ask.locked ? "Send to admin" : "Yes, change it"}</button>
          </div>
        </Sheet>
      ) : null}
    </GuardContext.Provider>
  );
}
