import { Link } from "react-router";
import { useT } from "../i18n";
import "./settings.css";

/** The ad wording appears with the ads, so the page is true in every build. */
const ADS = Boolean(import.meta.env.VITE_ADSENSE_CLIENT && import.meta.env.VITE_ADSENSE_SLOT) || import.meta.env.VITE_ADS_PREVIEW === "1";

/** The website's privacy policy. The Android app has its own (src/android/PrivacyPage.tsx): it has no ads, shops or map. */
export function PrivacyPage() {
  const t = useT();
  return (
    <div className="prefs">
      <Link to="/settings" className="prefs__back">← {t("set.title")}</Link>
      <h1>{t("an.privacy")}</h1>
      <section className="about" lang="en">
        <p>Last updated: 24 December 2026</p>
        <p>This policy covers the Dear Draw website. Dear Draw is independent. It is not run by, approved by or connected to any government, state lottery or lottery organiser.</p>
        <h2>Who it is for</h2>
        <p>Dear Draw is for adults aged 18 and over. It does not sell lottery tickets, take bets or pay prizes.</p>
        <h2>What stays on your device</h2>
        <p>Your language and sound choices, saved numbers, ledger entries, and a copy of past results. The shop and ticket pages are a demo: names, phone numbers, tickets and other details typed there are kept only in your browser and are not sent to us. Clearing this website's data in your browser removes all of it.</p>
        <h2>What the website sends</h2>
        <p>Your browser downloads pages and results from our servers. As with any website, the servers and the companies that host them, such as Cloudflare, receive your internet address and basic technical details. We use them to deliver the site and limit abuse, not to identify you. Cloudflare also counts visits and page speed for us.</p>
        <h2>Location, camera and notifications</h2>
        <p>These are used only if you allow them. Your location is used on your device to show shops near you, and photos of tickets are read on your device. We do not receive either.</p>
        <p>The shop map comes from OpenFreeMap, which sees which map areas your browser asks for. If you tap for directions, Google Maps opens and Google's own policy applies.</p>
        <h2>Advertising</h2>
        {ADS ? (
          <>
            <p>The website is paid for by ads from Google AdSense. Google and its partners use cookies or similar technologies to show ads, limit how often you see one and measure them. Ads may be based on your visits to this and other websites.</p>
            <p>You can turn off personalised ads in <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Google's Ads Settings</a>. Google explains <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">how it uses information from websites that use its services</a>.</p>
            <p>We do not choose the individual ads, and an ad is not a recommendation from us.</p>
          </>
        ) : <p>The website shows no ads and sets no advertising cookies. We will update this page before that changes.</p>}
        <h2>If you email us</h2>
        <p>We receive your email address and what you write, and use them only to answer you. Ask us at any time to delete your messages.</p>
        <h2>Contact</h2>
        <p>EVALIXON, <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
      </section>
    </div>
  );
}
