import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import { IconArrow } from "../components/icons";
import { LanguageArt, LawArt } from "../components/layout/topArt";
import { setSoundOn, soundOn } from "../components/show/sound";
import { LANGS, setLang, useLang, useT } from "../i18n";
import "../pages/settings.css";
import "./android.css";

const SoundArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M4 12h5l8-7v22l-8-7H4z" fill="#ffd05c" /><path d="M21 11.500c2.500 2.500 2.500 6.500 0 9M24.500 8c4.500 4.500 4.500 11.500 0 16" fill="none" stroke="#7fd4ff" strokeWidth="2.400" strokeLinecap="round" />
  </svg>
);

/** Settings and about: language, sound, who we are not, where to check, privacy. `children` are settings only the Android app has. */
export function AboutPage({ children }: { children?: ReactNode }) {
  const t = useT();
  const lang = useLang();
  const { baseUrl } = useApiRuntime();
  const [sound, setSound] = useState(soundOn);
  return (
    <div className="prefs">
      <h1>{t("set.title")}</h1>
      <section className="prefs__row prefs__row--open">
        <LanguageArt /><span><b>{t("lang.button")}</b>{t("menu.languageText")}</span>
        <div role="group" aria-label={t("lang.title")}>{LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)}>{l.label}</button>)}</div>
      </section>
      {children}
      <section className="prefs__row prefs__row--open">
        <SoundArt /><span><b>{t("r.sound")}</b>{t("an.soundText")}</span>
        <div role="group" aria-label={t("r.sound")}>{[true, false].map((on) => <button type="button" key={String(on)} aria-pressed={sound === on} onClick={() => { setSoundOn(on); setSound(on); }}>{t(on ? "an.on" : "an.off")}</button>)}</div>
      </section>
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
        <p lang="en"><a href="https://www.evalixon.com" target="_blank" rel="noreferrer">A product by EVALIXON</a></p>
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
