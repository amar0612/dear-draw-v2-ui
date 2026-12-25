import { Link } from "react-router";
import { useT } from "../i18n";
import "./settings.css";

/**
 * The website's privacy policy: short, and true with or without ads, so it need not change the day they start.
 * The Android app has its own (src/android/PrivacyPage.tsx).
 */
export function PrivacyPage() {
  const t = useT();
  return (
    <div className="prefs">
      <Link to="/settings" className="prefs__back">← {t("set.title")}</Link>
      <h1>{t("an.privacy")}</h1>
      <section className="about" lang="en">
        <p>Dear Draw is an independent website for adults aged 18 and over. You can read results without an account.</p>
        <h2>Your information</h2>
        <p>Your choices, saved numbers and anything you type into the demo shops stay in your browser. Location and camera are used only if you allow them, and only on your device.</p>
        <h2>Services we use</h2>
        <p>Our hosting, visitor count and map providers receive basic technical details, such as your internet address, to do their work. Our visitor counter keeps totals only, not who you are.</p>
        <h2>Ads</h2>
        <p>Ads help keep Dear Draw free. When ads are shown, Google and its partners may use cookies to choose and measure them, based on your visits to this and other websites. You can turn off personalised ads in <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Ads Settings</a>, or read <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">how Google uses this information</a>.</p>
        <h2>Contact</h2>
        <p>EVALIXON, <a href="mailto:hello@evalixon.com">hello@evalixon.com</a>. We use your email only to answer you.</p>
        <p className="about__version">Updated 24 December 2026</p>
      </section>
    </div>
  );
}
