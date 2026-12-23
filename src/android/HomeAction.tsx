import { Link } from "react-router";
import { GearArt } from "../components/layout/topArt";
import { useT } from "../i18n";

/** Settings, in the corner of the sky card on Home. */
export function HomeAction() {
  const t = useT();
  return <Link to="/about" className="sky__action" aria-label={t("set.title")}><GearArt /></Link>;
}
