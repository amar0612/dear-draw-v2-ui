import { useApiRuntime } from "../api/context";
import { Legend } from "../components/Legend";
import { PageHead } from "../components/PageHead";

export function AboutPage() {
  const { mode } = useApiRuntime();
  return (
    <>
      <PageHead eyebrow="Method" title="How results work" lede="What each label means, and where every number comes from." />
      <Legend />
      <div className="prose">
        <h2>Published only</h2>
        <p>
          Numbers appear only for draws whose state is <strong>Published</strong>. A draw that is awaiting a result, under review, being checked,
          missing or cancelled shows its state and never numbers, not even ones seen earlier.
        </p>
        <h2>Verified and provisional</h2>
        <p>
          A <strong>verified</strong> result is corroborated by at least two currently approved independent sources, or verified by a recorded operator
          decision or an official document. Anything less is <strong>provisional</strong>: it can still change, and a verified result can become
          provisional again if a source loses approval. This site shows exactly the status the results service reports and never upgrades it.
        </p>
        <h2>Provenance</h2>
        <p>
          Every result lists the approved sources it rests on, whether it was established automatically from source observations or by a recorded
          operator decision, when, and its version. A version above 1 means the result was corroborated or corrected after it first appeared; corrections
          create new versions, never silent edits. Observations from sources that are not approved count toward the basis but are never named.
        </p>
        <h2>Prize tiers</h2>
        <p>
          Tiers are shown in the order and with the labels the results service publishes. In tiers marked as sorted, positions carry no meaning.
        </p>
        <h2>Times</h2>
        <p>Draw dates are the local date of the draw. Times are shown in the draw's own time zone (India Standard Time for Nagaland draws).</p>
        <h2>Data in this build</h2>
        <p>
          {mode === "mock"
            ? "This build uses synthetic data generated in your browser. None of its numbers are real lottery results and its source names are fictional. It exists to develop and review the interface before the public results service is approved."
            : "This build reads from the Dear Draw public results API (v1)."}
        </p>
        <p>Dear Draw is an information service. It does not sell tickets and does not check tickets.</p>
      </div>
    </>
  );
}
