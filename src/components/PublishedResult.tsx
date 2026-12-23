import type { Result } from "../api/types";
import { useResultText } from "../i18n/format";
import { ResultBoard } from "./ResultBoard";

/** Full published result: the prize sheet. */
export function PublishedResult({ result, heading }: { result: Result; heading?: string }) {
  const { t, date } = useResultText();
  return (
    <section className="sheet" aria-label={heading ?? t("r.resultOf", { draw: result.draw_name })}>
      <header className="sheet__head">
        <h2>{heading ?? result.draw_name}</h2>
        <p>
          {result.draw_name} · {date(result.draw_date)}
        </p>
      </header>
      <ResultBoard result={result} />
    </section>
  );
}
