import { useEffect, useId, useRef, useState } from "react";
import { LANGS, setLang, useLang, useT } from "../i18n";

/** Globe button with a short menu of languages. Used in the top bar, sidebar and login screens. */
export function LanguageSwitch({ variant = "top" }: { variant?: "top" | "side" | "glass" }) {
  const lang = useLang();
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.id === lang) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div className={`lang lang--${variant}`} ref={box}>
      <button
        type="button" className="lang__btn" aria-haspopup="true" aria-expanded={open} aria-controls={`${id}-m`}
        aria-label={`${t("lang.button")}: ${current?.label}`} onClick={() => setOpen((o) => !o)} data-testid="lang-button"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        <span className="lang__short" lang={current?.id}>{current?.short}</span>
      </button>
      {open ? (
        <div className="lang__menu" id={`${id}-m`} role="group" aria-label={t("lang.title")}>
          <p className="lang__title">{t("lang.title")}</p>
          {LANGS.map((l) => (
            <button
              type="button" key={l.id} lang={l.id} className="lang__opt" aria-pressed={l.id === lang}
              onClick={() => { setLang(l.id); setOpen(false); }} data-testid={`lang-${l.id}`}
            >
              {l.label}
            </button>
          ))}
          {lang !== "en" ? <p className="lang__note">{t("lang.note")}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
