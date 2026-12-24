import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { AlertsControl } from "../components/AlertsControl";
import { IconArrow } from "../components/icons";
import { LanguageArt, LawArt, OfficeArt } from "../components/layout/topArt";
import { LANGS, setLang, useLang, useT } from "../i18n";
import { NotFoundPage } from "./NotFoundPage";
import "./settings.css";

function Row({ to, art, title, text }: { to: string; art: ReactNode; title: string; text: string }) {
  return <Link to={to} className="prefs__row">{art}<span><b>{title}</b>{text}</span><IconArrow aria-hidden="true" /></Link>;
}

/** Settings, and inside it Regulation, which leads to the admin login. */
export function SettingsPage() {
  const { part } = useParams();
  const t = useT();
  const lang = useLang();
  if (part && part !== "regulation") return <NotFoundPage />;
  if (part) return (
    <div className="prefs">
      <Link to="/settings" className="prefs__back">← {t("set.title")}</Link>
      <h1>{t("set.regulation")}</h1>
      <ul className="prefs__rules"><li>{t("set.rule1")}</li><li>{t("set.rule2")}</li><li>{t("set.rule3")}</li></ul>
      <Row to="/settings/administration" art={<OfficeArt />} title={t("set.admin")} text={t("set.adminText")} />
    </div>
  );
  return (
    <div className="prefs">
      <h1>{t("set.title")}</h1>
      <section className="prefs__row prefs__row--open"><LanguageArt /><span><b>{t("lang.button")}</b>{t("menu.languageText")}</span>
        <div role="group" aria-label={t("lang.title")}>{LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)}>{l.label}</button>)}</div></section>
      <AlertsControl variant="side" />
      <Row to="/settings/regulation" art={<LawArt />} title={t("set.regulation")} text={t("set.regulationText")} />
      <Row to="/privacy" art={<LawArt />} title={t("an.privacy")} text={t("set.privacyText")} />
      {/* Sambad's own wording. It must not suggest that Dear Draw is official, a partner or endorsed. */}
      <p className="prefs__credit" lang="en"><a href="https://sambad.com" target="_blank" rel="noreferrer">Results data: Sambad.com API</a></p>
    </div>
  );
}
