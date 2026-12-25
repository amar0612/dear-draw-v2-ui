import { useDefinitions, useLatestResults, useResultsHistory } from "../api/queries";
import { RELEASE_1_DRAWS } from "../app/release";
import { RESULTS_ONLY } from "../app/features";
import { AdSlot } from "../components/AdSlot";
import { DrawSpotlight } from "../components/DrawSpotlight";
import { ScratchCheck } from "../components/home/ScratchCheck";
import { SkyHero } from "../components/home/SkyHero";
import { LiveTicker } from "../components/LiveTicker";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import type { ReactNode } from "react";
import { previousScheduled } from "../domain/schedule";
import { useNow } from "../hooks/useNow";
import { useT } from "../i18n";
import { VisitorLine } from "../visitors/VisitorLine";
import "../components/home/home.css";

/** `heroAction` is an extra control in the corner of the sky card. */
export function DashboardPage({ heroAction }: { heroAction?: ReactNode }) {
  const t = useT();
  const defs = useDefinitions();
  const latest = useLatestResults();
  const ticker = useResultsHistory({}, 12);
  const now = useNow(30_000);

  const release = RELEASE_1_DRAWS.flatMap((r) => defs.data?.data.find((d) => d.id === r.id) ?? []);
  const tz = release[0]?.time_zone ?? "Asia/Kolkata";
  // The draw held most recently comes first, so the newest number is always in view.
  const heldAt = (id: string) => {
    const d = release.find((x) => x.id === id);
    return (d && previousScheduled(d, now)?.at) ?? "";
  };
  const tickets = [...release].sort((a, b) => heldAt(b.id).localeCompare(heldAt(a.id)));
  const latestOf = (id: string) => (latest.isError ? undefined : latest.data?.data.find((r) => r.definition_id === id));
  const newest = tickets.flatMap((d) => latestOf(d.id) ?? []);

  return (
    <div className="home">
      <SkyHero definitions={release} timeZone={tz} action={heroAction} />

      {ticker.data?.pages[0]?.data.length ? <LiveTicker results={ticker.data.pages[0].data} /> : null}

      <section className="section" aria-labelledby="home-results">
        <h2 className="section__title" id="home-results">{t("r.latestResults")}</h2>
        {defs.isPending ? (
          <LoadingBlock label={t("r.loadingToday")} lines={4} />
        ) : defs.isError ? (
          <ErrorBlock error={defs.error} onRetry={() => void defs.refetch()} />
        ) : release.length === 0 ? (
          <EmptyBlock title={t("r.noDraws")}>{t("r.noDrawsText")}</EmptyBlock>
        ) : (
          <div className="tk-row">
            {tickets.map((d) => <DrawSpotlight key={d.id} definition={d} latest={latestOf(d.id)} />)}
          </div>
        )}
      </section>

      {newest.length ? <AdSlot /> : null}
      {!RESULTS_ONLY && newest.length ? <ScratchCheck results={newest} /> : null}
      {RESULTS_ONLY ? null : <VisitorLine />}
    </div>
  );
}
