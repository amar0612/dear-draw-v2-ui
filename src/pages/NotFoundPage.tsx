import { Link } from "react-router";
import { useT } from "../i18n";

export function NotFoundPage({ title, text }: { title?: string; text?: string }) {
  const t = useT();
  return (
    <div className="status-block">
      <p className="status-block__title">{title ?? t("r.nf")}</p>
      <p className="status-block__text">{text ?? t("r.nfText")}</p>
      <Link className="btn btn--primary" to="/">{t("r.goHome")}</Link>
    </div>
  );
}
