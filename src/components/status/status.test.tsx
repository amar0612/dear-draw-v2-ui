import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import type { ReactElement } from "react";
import { i18n } from "../../i18n";
import { PROVENANCE_STATUSES } from "../../domain/provenance";
import { DRAW_STATES } from "../../domain/drawState";
import { DRAW_STATE_META, FRESHNESS_META, PROVENANCE_META, SYNC_META, type SyncState } from "./statusMeta";
import { ProvenanceBadge } from "./ProvenanceBadge";
import { DrawStateBadge } from "./DrawStateBadge";
import { SyncStatusChip } from "./SyncStatusChip";
import { FreshnessStamp } from "./FreshnessStamp";
import { en } from "../../i18n/en";

const wrap = (ui: ReactElement) => render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);

describe("status presentation (docs/DESIGN_SYSTEM.md §4)", () => {
  it("gives every provenance status its own icon and its own label", () => {
    const icons = PROVENANCE_STATUSES.map((s) => PROVENANCE_META[s].Icon);
    const labels = PROVENANCE_STATUSES.map((s) => en.provenance[s].label);
    expect(new Set(icons).size).toBe(6);
    expect(new Set(labels).size).toBe(6);
  });

  it("uses icons for draw states, sync and freshness that no provenance status uses (except the QUARANTINED presentation)", () => {
    const provenanceIcons = new Set(Object.values(PROVENANCE_META).map((m) => m.Icon));
    const others = [
      ...DRAW_STATES.filter((s) => s !== "under_review" && s !== "withheld").map((s) => DRAW_STATE_META[s].Icon),
      ...Object.values(SYNC_META).map((m) => m.Icon),
      ...Object.values(FRESHNESS_META).map((m) => m.Icon)
    ];
    for (const icon of others) expect(provenanceIcons.has(icon)).toBe(false);
    expect(new Set(others).size).toBe(others.length);
    expect(DRAW_STATE_META.under_review).toBe(PROVENANCE_META.QUARANTINED);
  });

  it("labels provisional results with the owner's Provisional / Unverified wording (OD14)", () => {
    wrap(<ProvenanceBadge status="PROVISIONAL" />);
    expect(screen.getByTestId("provenance-badge")).toHaveTextContent("Provisional · Unverified");
  });

  it("shows the simulated status only next to a Mock fixture badge", () => {
    wrap(<ProvenanceBadge status="MOCK_FIXTURE" simulates="OFFICIAL_VERIFIED" />);
    expect(screen.getByTestId("provenance-badge")).toHaveTextContent("Mock fixture");
    expect(screen.getByTestId("provenance-simulates")).toHaveTextContent("simulates: Verified");
  });

  it("ignores `simulates` on a real status", () => {
    wrap(<ProvenanceBadge status="PROVISIONAL" simulates="OFFICIAL_VERIFIED" />);
    expect(screen.queryByTestId("provenance-simulates")).toBeNull();
  });

  it.each(PROVENANCE_STATUSES)("renders %s with a visible label and an accessible explanation", (status) => {
    wrap(<ProvenanceBadge status={status} />);
    const badge = screen.getByTestId("provenance-badge");
    expect(badge).toHaveTextContent(en.provenance[status].label);
    expect(badge).toHaveTextContent(en.provenance[status].detail);
  });

  it.each(DRAW_STATES)("renders draw state %s", (state) => {
    wrap(<DrawStateBadge state={state} />);
    expect(screen.getByTestId("draw-state-badge")).toHaveTextContent(en.drawState[state].label);
  });

  it.each(Object.keys(SYNC_META) as SyncState[])("renders sync state %s", (state) => {
    wrap(<SyncStatusChip state={state} />);
    expect(screen.getByTestId("sync-status")).toHaveTextContent(en.sync[state]);
  });

  it("shows freshness in the given time zone and marks stale data", () => {
    const { rerender } = wrap(<FreshnessStamp updatedAt="2026-11-26T07:30:00Z" timeZone="Asia/Kolkata" stale={false} />);
    expect(screen.getByTestId("freshness")).toHaveTextContent(/Updated 26 Nov 2026.*IST/);
    rerender(
      <I18nextProvider i18n={i18n}>
        <FreshnessStamp updatedAt="2026-11-26T07:30:00Z" timeZone="Asia/Kolkata" stale />
      </I18nextProvider>
    );
    expect(screen.getByTestId("freshness")).toHaveTextContent(/May be out of date/);
  });
});
