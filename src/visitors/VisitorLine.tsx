import { useT } from "../i18n";
import { useVisitors } from "./visitors";
import "./visitors.css";

/** Small numbers make a site look empty, so each one waits for its minimum. The preview shows them from the start. */
const PREVIEW = import.meta.env.VITE_VISITORS_PREVIEW === "1";
const MIN_NOW = PREVIEW ? 1 : 10;
const MIN_VISITS = PREVIEW ? 1 : 1000;

export function VisitorLine() {
  const t = useT();
  const v = useVisitors();
  const now = v !== null && v.now >= MIN_NOW, visits = v !== null && v.visits >= MIN_VISITS;
  if (!v || (!now && !visits)) return null;
  const n = (x: number) => x.toLocaleString("en-IN");
  return (
    <p className="visitors" data-testid="visitors">
      {now ? <span><i aria-hidden="true" />{t("v.now", { n: n(v.now) })}</span> : null}
      {visits ? <span>{t("v.visits", { n: n(v.visits) })}</span> : null}
    </p>
  );
}
