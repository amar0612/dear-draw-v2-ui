import { Link } from "react-router";
import "../pages/settings.css";
import "./android.css";

/** The same text as the public page, docs/store/privacy.html. A test compares them. */
export function PrivacyPage() {
  return (
    <div className="prefs" lang="en">
      <Link to="/about" className="prefs__back">← Settings</Link>
      <h1>Privacy</h1>
      <section className="about">
        <p>Last updated: 24 December 2026</p>
        <p>This policy covers the Dear Draw app for Android. This version has no accounts, no advertising and no analytics. It does not ask for your name, phone number, location, contacts, photos or files, and it does not sell or share personal information.</p>
        <h2>Who the app is for</h2>
        <p>Dear Draw is for adults aged 18 and over. It is not meant for children, and we do not knowingly collect information from them.</p>
        <p>The app only shows published lottery results. It does not sell or promote online lottery tickets, take bets or pay prizes, so it never asks for payment or bank details.</p>
        <h2>What the app sends</h2>
        <p>To load results, the app downloads files from our results server: the latest results, and the months of past results it needs. As with any internet request, the server and the company that hosts it (Cloudflare) receive your phone's internet address and basic technical details. They are used to deliver results and to limit abuse, and we do not use them to identify you.</p>
        <p>Numbers you type into "Search this result" are compared on your phone. They are not sent anywhere.</p>
        <h2>What stays on your phone</h2>
        <p>Your language, sound and reminder choices, and a copy of past results so they are downloaded only once. Uninstalling the app removes them.</p>
        <h2>Reminders</h2>
        <p>Result reminders are off until you turn them on. Your phone makes them itself; nothing about them is sent to us.</p>
        <h2>If you email us</h2>
        <p>We receive your email address and what you write, and use them only to answer you. Ask us at any time to delete your messages.</p>
        <h2>Links</h2>
        <p>Links to other websites open in your browser, where those websites' own privacy policies apply.</p>
        <h2>Changes</h2>
        <p>If a later version works differently, for example by showing ads, we will update this page before that version is released.</p>
        <h2>Contact</h2>
        <p>EVALIXON, <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
      </section>
    </div>
  );
}
