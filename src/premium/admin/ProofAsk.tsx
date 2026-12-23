import { useState } from "react";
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

/** On the seller's desk: the admin wants to see something before answering. */
export function ProofAsk() {
  const o = useOffice();
  const { seller } = usePremium();
  const { requests } = useShopLedger();
  const [bad, setBad] = useState(false);
  const open = casesOf({ ...o, samples: null }, seller, requests).filter((c) => { const w = workOf(o, c); return w.asked && !w.reply; });
  const take = async (c: Case, file: File | undefined) => {
    if (!file) return;
    setBad(false);
    try { sendProof(c, await small(file)); } catch { setBad(true); }
  };
  return open.map((c) => (
    <section className="proof-ask" key={c.id} aria-label="The admin needs a photo" data-testid="proof-ask">
      <h2>The admin needs: {workOf(o, c).asked?.what}</h2>
      <p>For your request: {c.dept === "names" ? `new name “${c.lines[0]?.to}”` : c.title}</p>
      <label><IconCamera aria-hidden="true" /> Send a photo<input type="file" accept="image/*" onChange={(e) => { void take(c, e.target.files?.[0]); e.target.value = ""; }} /></label>
      {bad ? <p role="alert">That photo didn't work. Try another one.</p> : null}
    </section>
  ));
}
