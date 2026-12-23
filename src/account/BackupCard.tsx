import { useEffect, useState } from "react";
import { IconAlert, IconCloudCheck, IconCloudOff, IconRefresh } from "../components/icons";
import { Sheet } from "../premium/components/Sheet";
import { backUpNow, startBackup, switchShop, useBackup } from "./backup";
import { account } from "./client";
import { SignIn } from "./SignIn";
import "./account.css";

const when = (at: string | undefined, now: number) => {
  if (!at) return "not yet";
  const m = Math.floor((now - Date.parse(at)) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  return new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Whether the shop's records are safe online, and how to make them so. */
export function BackupCard({ now }: { now: number }) {
  const a = account();
  const { session, backup: b } = useBackup();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { if (a) startBackup(); }, [a]);
  if (!a) return null;
  const on = session.signedIn;
  const safe = on && b.phase !== "failed" && b.phase !== "other";
  const Icon = !on ? IconCloudOff : safe ? IconCloudCheck : IconAlert;

  return (
    <section className="bk" data-safe={safe || undefined} aria-labelledby="bk-title" data-testid="backup">
      <span className="bk__art" aria-hidden="true"><Icon /></span>
      <h2 id="bk-title">{!on ? "Keep your ledger safe" : b.phase === "other" ? "Another shop is on this phone" : b.phase === "failed" ? "Not backed up yet" : "Your ledger is backed up"}</h2>
      <p role="status">
        {!on ? "If you lose this phone, your tickets, sales and credit are lost with it. Sign in once and a copy stays safe online."
          : b.phase === "other" ? "It belongs to a different account. That shop's last backup stays online."
          : b.phase === "failed" ? `${b.message ?? ""} Your records are still on this phone.`
          : b.phase === "saving" ? "Saving now…" : `Last saved ${when(b.at, now)}. New changes save by themselves.`}
      </p>
      {on && b.late ? <p className="bk__note">{s(b.late, "change was", "changes were")} made after the day was locked. The admin has been asked.</p> : null}
      {on && b.replaced ? <p className="bk__note">{s(b.replaced, "record was", "records were")} also changed on another phone. The other phone's copy is shown.</p> : null}
      {on && b.refused ? <p className="bk__note">{s(b.refused, "record", "records")} could not be saved online. Please contact us.</p> : null}
      <div className="bk__do">
        {!on ? <button type="button" className="btn btn--primary" onClick={() => setOpen(true)} data-testid="backup-on">Back up my ledger</button>
          : b.phase === "other" ? <button type="button" className="btn btn--primary" onClick={() => void switchShop()}>Open my own shop</button>
          : <button type="button" className="btn" disabled={b.phase === "saving"} onClick={() => void backUpNow()}><IconRefresh aria-hidden="true" /> Save now</button>}
        {on ? <button type="button" className="btn" onClick={() => setLeaving(true)}>Sign out</button> : null}
      </div>
      {a.practice ? <p className="bk__demo">Practice: this backup stays in this browser.</p> : null}
      {open ? <SignIn why="Online backup" onClose={() => setOpen(false)} onDone={() => { setOpen(false); void backUpNow(); }} /> : null}
      {leaving ? (
        <Sheet title="Sign out?" plain onClose={() => setLeaving(false)}>
          <div className="acc">
            <p>Your records stay on this phone, but new changes will not be backed up until you sign in again.</p>
            <button type="button" className="btn btn--primary btn--block" onClick={() => void backUpNow().then(() => a.signOut()).then(() => setLeaving(false))}>Save and sign out</button>
            <button type="button" className="btn btn--block" onClick={() => setLeaving(false)}>Stay signed in</button>
          </div>
        </Sheet>
      ) : null}
    </section>
  );
}

/** On a phone with nothing on it yet: a seller who backed up before gets the whole shop again. */
export function RestoreShop() {
  const a = account();
  const [open, setOpen] = useState(false);
  const [none, setNone] = useState(false);
  if (!a) return null;
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)} data-testid="backup-restore">Bring my shop back</button>
      {none ? <p role="status">No backup was found for this number. Start with step 1.</p> : null}
      {open ? <SignIn why="Online backup" onClose={() => setOpen(false)} onDone={() => { setOpen(false); void backUpNow().then(() => setNone(true)); }} /> : null}
    </>
  );
}
