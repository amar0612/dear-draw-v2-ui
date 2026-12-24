import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useT } from "../i18n";
import "./ads.css";

const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT ?? "";
const UNIT = import.meta.env.VITE_ADSENSE_SLOT ?? "";
const PREVIEW = import.meta.env.VITE_ADS_PREVIEW === "1";

/** Taps in this visit, counted only while there can be ads. */
let taps = 0;
if (typeof document !== "undefined" && (PREVIEW || (CLIENT && UNIT))) document.addEventListener("click", () => { taps += 1; }, true);

type AdWindow = Window & { adsbygoogle?: unknown[] };

function load() {
  if (document.querySelector("script[data-ads]")) return;
  const s = document.createElement("script");
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`;
  s.async = true;
  s.crossOrigin = "anonymous";
  s.dataset.ads = "";
  document.head.append(s);
}

function Unit() {
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    load();
    try { ((window as AdWindow).adsbygoogle ??= []).push({}); } catch { /* blocked or no ad: the page works without it */ }
  }, []);
  return <ins className="adsbygoogle" data-ad-client={CLIENT} data-ad-slot={UNIT} data-ad-format="auto" data-full-width-responsive="true" />;
}

/**
 * One labelled ad, only on the website and only once an ad account is set. Pages place it after real results:
 * never on an empty or error page, and never beside a winning number or a button, where people tap by accident.
 * `after` holds the ad back until that many taps, for pages people explore. It is then added the next time the page
 * changes, never under a finger, and it is an ordinary ad in the page: Google does not allow our own pop-up ads.
 */
export function AdSlot({ after = 0 }: { after?: number }) {
  const t = useT();
  const { pathname, key } = useLocation();
  const [shown, setShown] = useState({ key, on: taps >= after });
  if (shown.key !== key) setShown({ key, on: taps >= after });
  if (!shown.on || (!PREVIEW && !(CLIENT && UNIT))) return null;
  return (
    <aside className="ad" aria-label={t("r.ad")}>
      <p>{t("r.ad")}</p>
      {PREVIEW ? <div className="ad__empty" data-testid="ad-preview" /> : <Unit key={pathname} />}
    </aside>
  );
}
