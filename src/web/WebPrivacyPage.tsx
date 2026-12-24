import { Link } from "react-router";
import "../pages/settings.css";
import "../android/android.css";

const ADS = Boolean(import.meta.env.VITE_ADSENSE_CLIENT);

/** The website's own policy. The Android app has a separate one, because it has no ads. */
export function WebPrivacyPage() {
  return (
    <div className="prefs" lang="en">
      <Link to="/about" className="prefs__back">← Settings</Link>
      <h1>Privacy</h1>
      <section className="about">
        <p>Last updated: 24 December 2026</p>
        <p>This policy covers the Dear Draw website. It has no accounts, and it does not ask for your name, phone number, location or files.</p>
        <h2>Who the website is for</h2>
        <p>Dear Draw is for adults aged 18 and over. It only shows published lottery results. It does not sell or promote online lottery tickets, take bets or pay prizes.</p>
        <h2>What the website sends</h2>
        <p>Your browser downloads pages and results from our servers. As with any website, the servers and the company that hosts them (Cloudflare) receive your internet address and basic technical details. They are used to deliver the site and to limit abuse, and we do not use them to identify you.</p>
        <p>Numbers you type into "Search this result" are compared on your device. They are not sent anywhere.</p>
        <h2>Advertising</h2>
        {ADS ? (
          <>
            <p>The website is paid for by ads from Google AdSense. Google and its partners use cookies or similar technologies to show ads, limit how often you see one, and measure them. Ads may be based on your visits to this and other websites.</p>
            <p>You can turn off personalised ads in <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Google's Ads Settings</a>. Google explains <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">how it uses information from websites that use its services</a>.</p>
            <p>We do not choose the individual ads, and an ad is not a recommendation from us.</p>
          </>
        ) : <p>The website shows no ads and sets no advertising cookies. We will update this page before that changes.</p>}
        <h2>What stays on your device</h2>
        <p>Your language and sound choices, and a copy of past results so they are downloaded only once. Clearing this website's data in your browser removes them.</p>
        <h2>If you email us</h2>
        <p>We receive your email address and what you write, and use them only to answer you. Ask us at any time to delete your messages.</p>
        <h2>Contact</h2>
        <p>EVALIXON, <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
      </section>
    </div>
  );
}
