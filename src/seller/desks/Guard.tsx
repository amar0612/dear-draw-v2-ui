import { useState, type ReactNode } from "react";
import { IconAlert } from "../../components/icons";
import { Sheet } from "../../premium/components/Sheet";
import type { Draft } from "../edits";
import { GuardContext } from "./view";

/** The ledger is the final record. A correction is shown in full, and is written only after the seller says they checked it. */
export function Guard({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<{ draft: Draft; done?: () => void } | null>(null);
  const [sure, setSure] = useState(false);
  const close = () => setAsk(null);
  return (
    <GuardContext.Provider value={(draft, done) => {
      if (!draft.edits.length) { done?.(); return; }
      setSure(false);
      setAsk({ draft, ...(done ? { done } : {}) });
    }}>
      {children}
      {ask ? (
        <Sheet plain title="Change the final record?" eyebrow={ask.draft.edits[0]?.label} onClose={close} testId="guard">
          <p className="bank-guard"><IconAlert aria-hidden="true" /><span>Your profit, dues and reports will follow this change. The old version stays in the edit history for good.</span></p>
          <ul className="bank-diff">
            {ask.draft.edits.map((e) => (
              <li key={e.id}><b>{e.field}</b><div><span><small>Now</small><s>{e.from}</s></span><i aria-hidden="true">→</i><span><small>After</small><strong>{e.to}</strong></span></div></li>
            ))}
          </ul>
          <label className="bank-sure"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} data-testid="guard-sure" />I checked this against my paper or cash</label>
          <div className="bank-do__main">
            <button type="button" className="btn" onClick={close}>Keep as it is</button>
            <button type="button" className="btn btn--primary" disabled={!sure} onClick={() => { ask.draft.apply(); close(); ask.done?.(); }} data-testid="guard-yes">Yes, change it</button>
          </div>
        </Sheet>
      ) : null}
    </GuardContext.Provider>
  );
}
