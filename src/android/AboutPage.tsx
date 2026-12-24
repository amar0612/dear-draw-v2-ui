import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import { IconArrow } from "../components/icons";
import { LanguageArt, LawArt } from "../components/layout/topArt";
import { LANGS, setLang, useLang, useT } from "../i18n";
import { ReminderSettings } from "./ReminderSettings";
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
        <LanguageArt /><span><b>{t("lang.button")}</b>{t("menu.languageText")}</span>
        <div role="group" aria-label={t("lang.title")}>{LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)}>{l.label}</button>)}</div>
      </section>
      <ReminderSettings />
      <section className="about" aria-labelledby="about-title">
        <h2 id="about-title">{t("an.about")}</h2>
        <p><strong>{t("an.independent")}</strong></p>
        <p>{t("an.source")}</p>
        <p>{t("an.official")}</p>
        <ul>
          <li><a href="https://www.nagalandlotteries.com" target="_blank" rel="noreferrer">Nagaland State Lotteries</a></li>
          <li><a href="https://www.sikkimlotteries.com" target="_blank" rel="noreferrer">Sikkim State Lotteries</a></li>
        </ul>
        <p>{t("an.noSales")}</p>
        <p>{t("an.questions")} <a href="mailto:hello@evalixon.com">hello@evalixon.com</a></p>
        <p className="about__version">{t("an.version", { v: __APP_VERSION__ })}{baseUrl?.includes("staging") ? " · test build" : ""}</p>
      </section>
      <section className="about" aria-labelledby="thanks-title">
        <h2 id="thanks-title">{t("an.thanks")}</h2>
        <p>{t("an.thanksText")}</p>
        <ul><li><a href="https://sambad.com" target="_blank" rel="noreferrer">sambad.com</a></li></ul>
      </section>
      <Link to="/privacy" className="prefs__row"><LawArt /><span><b>{t("an.privacy")}</b>{t("an.privacyText")}</span><IconArrow aria-hidden="true" /></Link>
    </div>
  );
}
