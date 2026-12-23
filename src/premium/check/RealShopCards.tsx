import { useCallback, useEffect, useState } from "react";
import { account, AccountError, say } from "../../account/client";
import { NOTES, WHY, type CheckAnswer, type PhotoKind, type ShopRequest, type ShopRequests } from "../../account/shopCheck";
import { CheckDecide, ShopFacts } from "./ShopRequest";

/** One shop, on the real service. Its photos load only when asked for, because each look is recorded. */
function Card({ r, busy, onAnswer, onFail }: { r: ShopRequest; busy: boolean; onAnswer: (a: CheckAnswer, why?: string) => void; onFail: (e: unknown) => void }) {
  const [seen, setSeen] = useState<{ kind: PhotoKind; src: string | null }[] | null>(null);
  const look = async () => {
    setSeen(r.photos.map(({ kind }) => ({ kind, src: null })));
    try { setSeen(await Promise.all(r.photos.map(async (p) => ({ kind: p.kind, src: (await account()?.shop.picture(p.id)) ?? null })))); }
    catch (e) { setSeen(null); onFail(e); }
  };
  return (
    <li className="paper adm__card" data-testid="shop-request">
      <p className="adm__meta">Sent {new Date(r.sent_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</p>
      <h3>{r.name}</h3>
      {seen ? <ShopFacts d={r} photos={seen} away={r.photos.find((p) => p.kind === "shop_photo")?.metres_away ?? null} notes={r.notes.map((n) => NOTES[n] ?? n)} />
        : <button type="button" className="btn btn--primary" onClick={() => void look()}>Open the photos and details</button>}
      {r.own ? <p className="adm__warn">This is your own shop. Another admin must answer.</p> : seen?.every((p) => p.src) ? <CheckDecide busy={busy} onAnswer={onAnswer} /> : null}
    </li>
  );
}

export function RealShopCards({ onSignIn }: { onSignIn: () => void }) {
  const [list, setList] = useState<ShopRequests | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const failed = useCallback((e: unknown) => { if (e instanceof AccountError && e.code === "step_up_required") onSignIn(); else setNote(say(e)); }, [onSignIn]);
  const load = useCallback(() => account()?.shop.requests().then(setList, failed), [failed]);
  useEffect(() => { void load(); }, [load]);
  const answer = async (r: ShopRequest, a: CheckAnswer, why?: string) => {
    if (busy) return;
    setBusy(true); setNote(null);
    try { await account()?.shop.decide(r, a, why); } catch (e) { failed(e); }
    await load();
    setBusy(false);
  };
  return (
    <section aria-labelledby="adm-shops">
      <h2 id="adm-shops">New shops{list ? ` (${list.waiting_total})` : ""}</h2>
      {note ? <p className="adm__warn" role="alert">{note}</p> : null}
      {!list ? <p className="adm__none">Loading…</p> : list.waiting.length ? <ul className="adm__list">{list.waiting.map((r) => <Card key={r.id + r.sha256} r={r} busy={busy} onAnswer={(a, why) => void answer(r, a, why)} onFail={failed} />)}</ul> : <p className="adm__none">No shops are waiting.</p>}
      {list?.answered.length ? <ul className="adm__log chk-log">{list.answered.slice(0, 5).map((x) => <li key={x.id} data-ok={x.status === "approved" || undefined}><b>{x.status === "approved" ? "Approved" : "Declined"}</b><span><strong>{x.name}</strong>{x.reason ? WHY[x.reason]?.admin ?? "" : "Shop check"}</span></li>)}</ul> : null}
      <button type="button" className="btn adm__back" onClick={() => void load()}>Look for new shops</button>
    </section>
  );
}
