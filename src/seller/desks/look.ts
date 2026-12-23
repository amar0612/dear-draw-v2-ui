import { useLayoutEffect, useState } from "react";

const KEY = "dd.shop.ledger.look";
type Look = "light" | "dark";
const read = (): Look => { try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch { return "light"; } };

/** The ledger opens on paper, which reads well in daylight. The seller can turn it to midnight; pop-ups follow. */
export function useLook(): [Look, () => void] {
  const [look, setLook] = useState(read);
  useLayoutEffect(() => {
    document.documentElement.dataset.ledger = look;
    return () => { delete document.documentElement.dataset.ledger; };
  }, [look]);
  const turn = () => {
    const next = look === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* It still changes for this visit. */ }
    setLook(next);
  };
  return [look, turn];
}
