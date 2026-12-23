import { useCallback, useEffect, useState, type ReactNode } from "react";
import { account, AccountError, say } from "../../account/client";
import { ITEM, type ProofWanted } from "../../account/proof";
import { useSession } from "../../account/session";
import { IconCamera } from "../../components/icons";
import { useShopLedger } from "../../seller/store";
import { checkPhoto } from "../photoGuard";
import { usePremium } from "../store";
import { casesOf, sendProof, useOffice, workOf, type Case } from "./office";
import "./case.css";

/** Draws the photo again, smaller: hidden details such as GPS are left behind. */
async function small(file: File): Promise<string> {
  const bmp = await createImageBitmap(await checkPhoto(file));
  const scale = Math.min(1, 1100 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.75);
}

function AskCard({ what, about, bad, busy, onFile }: { what: string; about: ReactNode; bad: string | null; busy?: boolean; onFile: (f: File) => void }) {
  return (
    <section className="proof-ask" aria-label="The admin needs a photo" aria-busy={busy} data-testid="proof-ask">
      <h2>The admin needs: {what}</h2>
      <p>For your request: {about}</p>
      <label><IconCamera aria-hidden="true" /> {busy ? "Sending…" : "Send a photo"}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} /></label>
      {bad ? <p role="alert">{bad}</p> : null}
    </section>
  );
}
const BAD = "That photo didn't work. Try another one.";

/** On the seller's desk: the admin wants to see something before answering. */
export function ProofAsk() {
  return account()?.practice === false ? <RealAsk /> : <PracticeAsk />;
}

/** Asked by a real admin. Looked for only while a request of this shop waits. */
function RealAsk() {
  const { signedIn } = useSession();
  const { nameRequest } = usePremium().seller;
  const { requests } = useShopLedger();
  const [list, setList] = useState<ProofWanted[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [bad, setBad] = useState<{ id: string; text: string } | null>(null);
  const waits = signedIn && (nameRequest?.status === "waiting" || requests.some((r) => r.status === "waiting"));
  // No connection: the next look finds it.
  const load = useCallback(() => account()?.proof.wanted().then(setList, () => undefined), []);
  useEffect(() => {
    if (!waits) return;
    void load();
    const again = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [waits, load]);
  const send = async (id: string, file: File) => {
    setBusy(id); setBad(null);
    try { await account()?.proof.send(id, await small(file)); await load(); } catch (e) { setBad({ id, text: e instanceof AccountError ? say(e) : BAD }); }
    setBusy(null);
  };
  return waits ? list.map((p) => <AskCard key={p.id} what={ITEM[p.item]} busy={busy === p.id} bad={bad?.id === p.id ? bad.text : null} onFile={(f) => void send(p.id, f)}
    about={p.what === "shop_name" ? "a new shop name" : "a change to a locked day"} />) : null;
}

function PracticeAsk() {
  const o = useOffice();
  const { seller } = usePremium();
  const { requests } = useShopLedger();
  const [bad, setBad] = useState(false);
  const open = casesOf({ ...o, samples: null }, seller, requests).filter((c) => { const w = workOf(o, c); return w.asked && !w.reply; });
  const take = async (c: Case, file: File) => {
    setBad(false);
    try { sendProof(c, await small(file)); } catch { setBad(true); }
  };
  return open.map((c) => <AskCard key={c.id} what={workOf(o, c).asked?.what ?? ""} about={c.dept === "names" ? `new name “${c.lines[0]?.to}”` : c.title} bad={bad ? BAD : null} onFile={(f) => void take(c, f)} />);
}
