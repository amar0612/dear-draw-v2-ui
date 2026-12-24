import { Link } from "react-router";
import "../pages/settings.css";
import "./android.css";

/** The same text goes on the web page named in the store listing: keep docs/ANDROID.md in step. */
export function PrivacyPage() {
  return (
    <div className="prefs" lang="en">
      <Link to="/about" className="prefs__back">← Settings</Link>
      <h1>Privacy</h1>
      <section className="about">
        <p>This version of Dear Draw has no accounts, no advertising and no analytics. It does not ask for your name, phone number, location, contacts, photos or files.</p>
        <h2>What the app sends</h2>
        <p>To load results, the app asks our results server for a draw or a range of dates. As with any internet request, the server and the company that hosts it (Cloudflare) receive your phone's internet address and basic technical details. We use them to deliver results and to limit abuse, and we do not use them to identify you.</p>
        <p>Numbers you type into "Search this result" are compared on your phone. They are not sent anywhere.</p>
        <h2>What stays on your phone</h2>
        <p>Your language, sound and reminder choices, your best score in the lantern game, and a copy of past results so they are downloaded only once. Uninstalling the app removes them.</p>
        <h2>Reminders</h2>
        <p>Result reminders are off until you turn them on. Your phone makes them itself; nothing about them is sent to us.</p>
        <h2>Links</h2>
        <p>Links to state lottery websites open in your browser, where those websites' own privacy policies apply.</p>
        <h2>Contact</h2>
        <p>EVALIXON, <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
      </section>
    </div>
  );
}
