import { useCallback, useEffect, useState, type FormEvent } from "react";
import { account, AccountError, say } from "../../account/client";
import { WHY, type PhotoKind, type ShopCheck, type ShopDetails } from "../../account/shopCheck";
import { SignIn } from "../../account/SignIn";
import { IconCamera, IconCheck, IconHourglass, IconPin, IconShieldCheck } from "../../components/icons";
import { PlaceName } from "../components/PlacePicker";
import { Sheet } from "../components/Sheet";
import { toLngLat } from "../geo";
import type { SellerProfile } from "../store";
import { Camera } from "./Camera";
import { hasMoved } from "./practice";
import "../desk/paper.css";
import "./check.css";

type Typed = Pick<ShopDetails, "owner_name" | "address" | "locality" | "district" | "pincode">;
const BLANK: Typed = { owner_name: "", address: "", locality: "", district: "Cooch Behar", pincode: "" };
const FIELDS: { id: keyof Typed; label: string; hint: string; bad: (v: string) => boolean; fix: string; auto?: string }[] = [
  { id: "owner_name", label: "Your full name", hint: "As on your ID", bad: (v) => v.length < 2 || /[\d@<>]/.test(v), fix: "Type your full name, without numbers.", auto: "name" },
  { id: "address", label: "Shop address", hint: "Shop number, road or market", bad: (v) => v.length < 3 || /[<>]/.test(v), fix: "Type your shop's address.", auto: "street-address" },
  { id: "locality", label: "Town or village", hint: "e.g. Dinhata", bad: (v) => v.length < 2 || /[<>]/.test(v), fix: "Type your town or village." },
  { id: "district", label: "District", hint: "e.g. Cooch Behar", bad: (v) => v.length < 2 || /[<>]/.test(v), fix: "Type your district." },
  { id: "pincode", label: "PIN code", hint: "6 digits", bad: (v) => !/^[1-9]\d{5}$/.test(v), fix: "Type the 6-digit PIN code.", auto: "postal-code" }
];
const PHOTOS: { kind: PhotoKind; title: string; text: string }[] = [
  { kind: "owner_photo", title: "You", text: "Your face, in good light" },
  { kind: "shop_photo", title: "Your shop", text: "The whole front, with its sign" }
];
const LIMIT = { owner_name: 100, address: 200, locality: 80, district: 80, pincode: 6 };

/** The seller asks for the shop check: details, two photos taken now, then an admin answers. */
export function CheckSheet({ seller, onClose, onPlace, onName }: { seller: SellerProfile; onClose: () => void; onPlace: () => void; onName: () => void }) {
  const a = account();
  const [info, setInfo] = useState<ShopCheck | null>(null);
  const [typed, setTyped] = useState<Typed>(BLANK);
  const [step, setStep] = useState<"details" | "photos">("details");
  const [shown, setShown] = useState<Partial<Record<PhotoKind, string>>>({});
  const [shooting, setShooting] = useState<PhotoKind | null>(null);
  const [wrong, setWrong] = useState<keyof Typed | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signing, setSigning] = useState(false);

  const failed = useCallback((e: unknown) => {
    if (e instanceof AccountError && ["signed_out", "step_up_required"].includes(e.code)) setSigning(true);
    else setNote(say(e));
  }, []);
  const load = useCallback(() => a?.shop.mine().then((x) => {
    setInfo(x);
    if (x.details) { const { owner_name, address, locality, district, pincode } = x.details; setTyped({ owner_name, address, locality, district, pincode }); }
  }, failed), [a, failed]);
  useEffect(() => { void load(); }, [load]);

  const run = async (go: () => Promise<ShopCheck>, then?: () => void) => {
    if (busy) return;
    setBusy(true); setNote(null);
    try { setInfo(await go()); then?.(); } catch (e) { failed(e); }
    setBusy(false);
  };

  const saveDetails = (e: FormEvent) => {
    e.preventDefault();
    const clean = Object.fromEntries(FIELDS.map((f) => [f.id, typed[f.id].replace(/\s+/g, " ").trim()])) as unknown as Typed;
    const bad = FIELDS.find((f) => f.bad(clean[f.id]));
    setWrong(bad?.id ?? null);
    if (bad) return document.getElementById(`chk-${bad.id}`)?.focus();
    if (!a || !seller.loc) return;
    const [lng, lat] = toLngLat(seller.loc);
    void run(() => a.shop.save({ ...clean, name: seller.name.trim(), state: "WB", lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }), () => { setShown({}); setStep("photos"); });
  };
  const took = (kind: PhotoKind, picture: string, at: { lat: number; lng: number } | null) => {
    setShooting(null);
    if (a) void run(() => a.shop.photo(kind, picture, at), () => setShown((s) => ({ ...s, [kind]: picture })));
  };

  if (signing) return <SignIn why="Shop check" onClose={() => { setSigning(false); if (!info) onClose(); }} onDone={() => { setSigning(false); setNote(null); void load(); }} />;
  if (shooting) return <Camera kind={shooting} practice={!!a?.practice} onClose={() => setShooting(null)} onTake={(p, at) => took(shooting, p, at)} />;

  const moved = hasMoved(info?.details, seller.loc);
  const stage = info?.stage === "checked" && moved ? "none" : info?.stage;
  const back = info?.reason && (stage === "asked" || stage === "declined") ? WHY[info.reason]?.seller ?? info.reason : null;
  const say_ = (title: string, text: string, icon: "ok" | "wait" | "no") => (
    <div className="chk chk--say paper" data-kind={icon} data-testid="check-state">
      <span aria-hidden="true">{icon === "ok" ? <IconShieldCheck /> : icon === "wait" ? <IconHourglass /> : <IconPin />}</span>
      <h3>{title}</h3><p>{text}</p>
    </div>
  );
  const need = !seller.name.trim() ? { text: "Name your shop first.", button: "Type the name", go: onName } : !seller.loc ? { text: "Put your shop on the map first.", button: "Open the map", go: onPlace } : null;

  return (
    <Sheet title="Shop check" onClose={onClose} testId="check-sheet">
      {!a ? say_("Not open yet", "Shop checks open together with the online service.", "wait")
        : !info ? <p className="chk__load" role="status">{note ?? "Loading…"}</p>
        : stage === "checked" ? say_("Your shop is checked", "Customers nearby see it when you go live. If your shop moves, it needs a new check.", "ok")
        : stage === "suspended" ? say_("This shop is suspended", "Please contact us. It can't be shown to customers now.", "no")
        : stage === "waiting" ? (
          <>
            {say_("With the admin", moved ? "Your shop's place changed after you sent this. Take it back and send it again." : "You can keep selling. Customers see your shop after the admin says yes.", "wait")}
            {note ? <p className="chk__bad" role="alert">{note}</p> : null}
            <button type="button" className="btn btn--block chk__undo" disabled={busy} onClick={() => void run(() => a.shop.takeBack(), () => { setShown({}); setStep("details"); })} data-testid="check-back">Take it back</button>
            {a.practice ? <p className="chk__hint"><strong>Practice:</strong> Admin 1 answers this. Sign out, then open Menu, Settings, Regulation, Administration.</p> : null}
          </>
        ) : need ? (
          <div className="chk paper"><p>{need.text}</p><button type="button" className="btn btn--primary btn--block" onClick={need.go}>{need.button}</button></div>
        ) : (
          <div className="chk paper">
            <ol className="chk__steps" aria-label="Steps"><li data-on={step === "details" || undefined}>1. Details</li><li data-on={step === "photos" || undefined}>2. Photos</li></ol>
            {back && step === "details" ? <p className="chk__bad" role="status">{stage === "asked" ? "Please correct this" : "The admin said no"}: {back}</p> : null}
            {info.stage === "checked" && moved ? <p className="chk__bad" role="status">Your shop moved, so it needs a new check.</p> : null}
            {step === "details" ? (
              <form onSubmit={saveDetails} noValidate>
                <p className="chk__shop"><strong>{seller.name}</strong>{seller.loc ? <span><IconPin aria-hidden="true" /> <PlaceName at={seller.loc} /></span> : null}<button type="button" onClick={onPlace}>Move the pin</button></p>
                {FIELDS.map((f) => (
                  <label className="field" key={f.id}>
                    <span className="field__label">{f.label}</span>
                    <input id={`chk-${f.id}`} className="input" value={typed[f.id]} placeholder={f.hint} maxLength={LIMIT[f.id]} inputMode={f.id === "pincode" ? "numeric" : "text"} autoComplete={f.auto ?? "off"}
                      aria-invalid={wrong === f.id || undefined} aria-describedby={wrong === f.id ? `chk-${f.id}-bad` : undefined}
                      onChange={(e) => { setWrong(null); setTyped({ ...typed, [f.id]: f.id === "pincode" ? e.target.value.replace(/\D/g, "") : e.target.value }); }} data-testid={`check-${f.id}`} />
                    {wrong === f.id ? <span className="field__error" id={`chk-${f.id}-bad`} role="alert">{f.fix}</span> : null}
                  </label>
                ))}
                <p className="chk__small">Only admins see your name, address and photos.</p>
                <button type="submit" className="btn btn--primary btn--block" disabled={busy} data-testid="check-next">Next: photos</button>
              </form>
            ) : (
              <>
                <div className="chk__photos">
                  {PHOTOS.map(({ kind, title, text }) => (
                    <button type="button" key={kind} data-done={info[kind] || undefined} disabled={busy} onClick={() => setShooting(kind)} data-testid={`check-${kind}`}>
                      <span>{shown[kind] ? <img src={shown[kind]} alt="" /> : info[kind] ? <IconCheck aria-hidden="true" /> : <IconCamera aria-hidden="true" />}</span>
                      <b>{title}</b><small>{info[kind] ? "Tap to take it again" : text}</small>
                    </button>
                  ))}
                </div>
                <p className="chk__small">Photos are taken now with your camera, not from your gallery.</p>
                <button type="button" className="btn btn--primary btn--block" disabled={busy || !info.owner_photo || !info.shop_photo} onClick={() => void run(() => a.shop.send())} data-testid="check-send">Send to the admin</button>
                <button type="button" className="btn btn--block" onClick={() => setStep("details")}>Back to details</button>
              </>
            )}
            {note ? <p className="chk__bad" role="alert">{note}</p> : null}
          </div>
        )}
    </Sheet>
  );
}

const CARD: Record<ShopCheck["stage"], [string, string, string]> = {
  none: ["Get your shop checked", "Customers see your shop only after an admin checks its photo and place.", "Start the check"],
  draft: ["Finish your shop check", "Your details are saved. Add the photos and send them.", "Continue"],
  waiting: ["The admin is checking your shop", "Customers see it as soon as it is approved.", "See the request"],
  asked: ["The admin needs a correction", "Fix it and send it again.", "Fix it"],
  declined: ["Your shop was not approved", "See why, and ask again.", "See why"],
  suspended: ["This shop is suspended", "Customers can't see it now.", "See more"],
  checked: ["Shop checked", "", ""]
};
/** On the desk until the shop is checked. */
export function CheckCard({ stage, onOpen }: { stage: ShopCheck["stage"]; onOpen: () => void }) {
  const [title, text, button] = CARD[stage];
  return (
    <section className="chk-card" data-stage={stage} aria-labelledby="chk-card-title" data-testid="check-card">
      <span aria-hidden="true">{stage === "waiting" ? <IconHourglass /> : <IconShieldCheck />}</span>
      <div><h2 id="chk-card-title">{title}</h2><p>{text}</p></div>
      <button type="button" className="btn" onClick={onOpen} data-testid="open-check">{button}</button>
    </section>
  );
}
