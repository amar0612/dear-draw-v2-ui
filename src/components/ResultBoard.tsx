import type { CSSProperties } from "react";
import { Link } from "react-router";
import type { Result } from "../api/types";
import { numberPath } from "../domain/numberHistory";
import { LiveNumber } from "./LiveNumber";
import { useApiRuntime } from "../api/context";
import { MockBadge } from "./Badges";

/**
 * Renders result.tiers exactly as given: tier order, labels and entry order
 * come from the API. Positions are shown only when a tier is `ordered`; the
 * first tier in the array is given headline styling, nothing is computed.
 */
export function ResultBoard({ result }: { result: Result }) {
  const { mode } = useApiRuntime();
  return (
    <div className={`board${mode === "mock" ? " board--mock" : ""}`} data-testid="result-board">
      {mode === "mock" ? (
        <p className="board__watermark">
          <MockBadge /> Generated for development. Not a real lottery result.
        </p>
      ) : null}
      {result.tiers.map((tier, i) => {
        const headline = i === 0;
        const wide = tier.entries.some((e) => e.length > 5);
        return (
          <section key={tier.id} className={`tier${headline ? " tier--headline" : ""}`} aria-labelledby={`tier-${result.draw_id}-${tier.id}`}>
            <div className="tier__head">
              <h3 className="tier__label" id={`tier-${result.draw_id}-${tier.id}`}>
                {tier.label}
              </h3>
              <span className="tier__count">
                {tier.entries.length} {tier.entries.length === 1 ? "entry" : "entries"}
                {tier.entries.length > 1 && !tier.ordered ? " · sorted" : ""}
              </span>
            </div>
            <ol className={`tier__entries${wide ? " tier__entries--wide" : ""}`}>
              {tier.entries.map((entry, idx) => (
                <li key={`${entry}-${idx}`}>
                  <Link
                    className="tier__entry"
                    to={`${numberPath(entry)}?from=${encodeURIComponent(result.draw_id)}`}
                    title={`History of ${entry}`}
                    style={{ "--i": idx } as CSSProperties}
                  >
                    {tier.ordered && tier.entries.length > 1 ? <span className="tier__pos">{idx + 1}</span> : null}
                    {headline ? <LiveNumber value={entry} size="lg" /> : entry}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <p className="tier__hint">Tap any number to see where it has appeared before.</p>
      <p className="tier__note">
        Format {result.format.id} v{result.format.version}. Entries are listed in the order published{result.tiers.some((t) => !t.ordered) ? "; in sorted tiers position carries no meaning" : ""}.
      </p>
    </div>
  );
}
