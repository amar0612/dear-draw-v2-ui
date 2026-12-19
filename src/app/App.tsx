import { lazy, Suspense } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { i18n } from "../i18n";
import { BrandMark } from "../components/BrandMark";
import { PreferencesProvider } from "./preferences";
import styles from "./App.module.css";

// Development-only gallery. In production builds import.meta.env.DEV is false,
// so this branch and the gallery chunk are removed entirely.
const Gallery = import.meta.env.DEV ? lazy(() => import("../dev/Gallery")) : null;

/**
 * FE0 entry. The data layer and the Customer and Retailer shells arrive in
 * later FE0 pull requests (docs/FE0_PLAN.md). The header shows the official
 * Split D mark (D13) beside the visible name.
 */
function Placeholder() {
  const { t } = useTranslation();
  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <p className={styles.wordmark}>
          <BrandMark size={28} className={styles.mark} />
          <span>{t("app.name")}</span>
        </p>
      </header>
      <main className={styles.main}>
        <h1>{t("app.name")}</h1>
        <p>This build is a development scaffold. No results or other data are shown yet.</p>
      </main>
    </div>
  );
}

export function App() {
  const showGallery = Gallery !== null && typeof window !== "undefined" && window.location.pathname === "/_gallery";
  return (
    <I18nextProvider i18n={i18n}>
      <PreferencesProvider>
        {showGallery ? (
          <Suspense fallback={null}>
            <Gallery />
          </Suspense>
        ) : (
          <Placeholder />
        )}
      </PreferencesProvider>
    </I18nextProvider>
  );
}
