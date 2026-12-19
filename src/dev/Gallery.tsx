import { useTranslation } from "react-i18next";
import { Banner } from "../components/Banner";
import { Button, IconButton } from "../components/Button";
import { Card } from "../components/Card";
import { Numeral } from "../components/Numeral";
import { SegmentedControl } from "../components/SegmentedControl";
import { DrawStateBadge } from "../components/status/DrawStateBadge";
import { FreshnessStamp } from "../components/status/FreshnessStamp";
import { ProvenanceBadge } from "../components/status/ProvenanceBadge";
import { SyncStatusChip } from "../components/status/SyncStatusChip";
import { SYNC_META, type SyncState } from "../components/status/statusMeta";
import {
  EmptyState,
  ErrorState,
  ExpiredState,
  LoadingState,
  NotAvailableState,
  OfflineState,
  PermissionDeniedState,
  ReadOnlyNotice,
  StaleNotice,
  ValidationErrorState
} from "../components/states/ScreenState";
import { DRAW_STATES } from "../domain/drawState";
import { PROVENANCE_STATUSES } from "../domain/provenance";
import { usePreferences, type MotionPreference, type TextScale, type ThemePreference } from "../app/preferences";
import { Info, Settings } from "lucide-react";
import styles from "./Gallery.module.css";

const TOKENS = [
  "surface-canvas", "surface-panel", "surface-elevated", "border-subtle", "border-strong", "text-primary", "text-secondary", "text-muted",
  "action-primary", "info-live", "highlight", "status-verified", "status-warning", "status-quarantined", "status-error", "status-unknown", "focus-ring"
];

/**
 * Development-only component gallery (docs/DESIGN_SYSTEM.md §5). Loaded only
 * when import.meta.env.DEV is true, so it is never part of a production
 * build. Values shown here are component demonstrations, not data.
 */
export default function Gallery() {
  const { t } = useTranslation();
  const { preferences, setPreference } = usePreferences();
  return (
    <main className={styles.page}>
      <h1>Design system gallery (development only)</h1>

      <section className={styles.section} aria-labelledby="g-prefs">
        <h2 id="g-prefs" className={styles.h2}>Preferences</h2>
        <SegmentedControl<ThemePreference>
          legend={t("preferences.theme.label")}
          value={preferences.theme}
          onChange={(v) => { setPreference("theme", v); }}
          options={[{ value: "system", label: t("preferences.theme.system") }, { value: "light", label: t("preferences.theme.light") }, { value: "dark", label: t("preferences.theme.dark") }]}
        />
        <SegmentedControl<TextScale>
          legend={t("preferences.textSize.label")}
          value={preferences.textScale}
          onChange={(v) => { setPreference("textScale", v); }}
          options={[{ value: "1", label: t("preferences.textSize.normal") }, { value: "1.15", label: t("preferences.textSize.large") }, { value: "1.3", label: t("preferences.textSize.larger") }]}
        />
        <SegmentedControl<MotionPreference>
          legend={t("preferences.motion.label")}
          value={preferences.motion}
          onChange={(v) => { setPreference("motion", v); }}
          options={[{ value: "system", label: t("preferences.motion.system") }, { value: "reduce", label: t("preferences.motion.reduce") }, { value: "full", label: t("preferences.motion.full") }]}
        />
      </section>

      <section className={styles.section} aria-labelledby="g-tokens">
        <h2 id="g-tokens" className={styles.h2}>Colour tokens</h2>
        <div className={styles.swatches}>
          {TOKENS.map((tok) => (
            <div key={tok} className={styles.swatch}>
              <div className={styles.chip} style={{ background: `var(--${tok})` }} />
              <code>--{tok}</code>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="g-type">
        <h2 id="g-type" className={styles.h2}>Typography</h2>
        <p className={styles.sample}>Dear Draw · डियर ड्र · ডিয়ার ড্র · ₹12,34,567</p>
        <p className={`${styles.sample} mono`}>0123456789 · ABCDEFGH</p>
        <p className={styles.note}>Script samples show font coverage only; they are not translations.</p>
      </section>

      <section className={styles.section} aria-labelledby="g-night">
        <h2 id="g-night" className={styles.h2}>Night style: cards, labels, numerals</h2>
        <Card variant="hud">
          <p className="eyebrow">Section label</p>
          <p className={styles.sample}>Featured card (hud variant)</p>
          <Numeral value="00X 00000" />
          <Numeral value="0000" size="md" />
        </Card>
        <Card>
          <p className="eyebrow">Section label</p>
          <p className={styles.sample}>Everyday card (panel variant)</p>
        </Card>
        <p className={styles.note}>Numerals here are placeholder digits, not draw results.</p>
      </section>

      <section className={styles.section} aria-labelledby="g-buttons">
        <h2 id="g-buttons" className={styles.h2}>Buttons</h2>
        <div className={styles.row}>
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="tertiary">Tertiary</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <IconButton label="Settings" icon={<Settings size={20} aria-hidden="true" />} />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="g-prov">
        <h2 id="g-prov" className={styles.h2}>Provenance</h2>
        <div className={styles.row}>
          {PROVENANCE_STATUSES.map((s) => <ProvenanceBadge key={s} status={s} />)}
        </div>
        <div className={styles.row}>
          <ProvenanceBadge status="MOCK_FIXTURE" simulates="OFFICIAL_VERIFIED" />
          <ProvenanceBadge status="MOCK_FIXTURE" simulates="PROVISIONAL" />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="g-draw">
        <h2 id="g-draw" className={styles.h2}>Draw states, sync, freshness</h2>
        <div className={styles.row}>{DRAW_STATES.map((s) => <DrawStateBadge key={s} state={s} />)}</div>
        <div className={styles.row}>{(Object.keys(SYNC_META) as SyncState[]).map((s) => <SyncStatusChip key={s} state={s} />)}</div>
        <div className={styles.row}>
          <FreshnessStamp updatedAt="2026-01-01T06:30:00Z" timeZone="Asia/Kolkata" stale={false} />
          <FreshnessStamp updatedAt="2026-01-01T06:30:00Z" timeZone="Asia/Kolkata" stale />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="g-banners">
        <h2 id="g-banners" className={styles.h2}>Banners and notices</h2>
        <Banner tone="info" icon={<Info size={18} aria-hidden="true" />}>Informational banner.</Banner>
        <StaleNotice />
        <ReadOnlyNotice />
      </section>

      <section className={styles.section} aria-labelledby="g-states">
        <h2 id="g-states" className={styles.h2}>Screen states</h2>
        <Card><LoadingState /></Card>
        <Card><EmptyState /></Card>
        <Card><ErrorState onRetry={() => undefined} /></Card>
        <Card><OfflineState /></Card>
        <Card><NotAvailableState /></Card>
        <Card><PermissionDeniedState /></Card>
        <Card><ValidationErrorState /></Card>
        <Card><ExpiredState /></Card>
      </section>
    </main>
  );
}
