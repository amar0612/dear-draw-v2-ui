import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import { IconArrow } from "../components/icons";
import { LanguageArt, LawArt } from "../components/layout/topArt";
import { LANGS, setLang, useLang, useT } from "../i18n";
import "../pages/settings.css";
import "./android.css";

/** Settings and about: language, who we are not, where to check, privacy. */
export function AboutPage() {
  const t = useT();
  const lang = useLang();
  const { baseUrl } = useApiRuntime();
  return (
    <div className="prefs">
      <h1>{t("set.title")}</h1>
      <section className="prefs__row prefs__row--open">
        <LanguageArt /><span><b>{t("lang.button")}</b>{lang === "en" ? t("menu.languageText") : t("lang.note")}</span>
        <div role="group" aria-label={t("lang.title")}>{LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)}>{l.label}</button>)}</div>
      </section>
      <section className="about" aria-labelledby="about-title" lang="en">
        <h2 id="about-title">About Dear Draw</h2>
        <p><strong>Dear Draw is an independent app. It is not run by, approved by or connected to any government, state lottery or lottery organiser.</strong></p>
        <p>It shows published results of the Nagaland Dear 1 PM and 8 PM draws and the Sikkim Dear 6 PM draw. Results come from a third-party results provider and can be late or wrong. "Provisional" means a result has not been confirmed yet.</p>
        <p>Official results are published by the state lotteries. Always check there before you claim a prize:</p>
        <ul>
          <li><a href="https://www.nagalandlotteries.com" target="_blank" rel="noreferrer">Nagaland State Lotteries</a></li>
          <li><a href="https://www.sikkimlotteries.com" target="_blank" rel="noreferrer">Sikkim State Lotteries</a></li>
        </ul>
        <p>Dear Draw does not sell tickets, take bets or pay prizes, and it never predicts winning numbers. For adults aged 18 and over.</p>
        <p>Questions: <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
        <p className="about__version">Version {__APP_VERSION__}{baseUrl?.includes("staging") ? " · test build" : ""}</p>
      </section>
      <Link to="/privacy" className="prefs__row"><LawArt /><span><b>Privacy</b>What this app does and does not collect.</span><IconArrow aria-hidden="true" /></Link>
    </div>
  );
}
