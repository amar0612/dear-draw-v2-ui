import { Link } from "react-router";
import { GearArt } from "../components/layout/topArt";
import { useT } from "../i18n";

const LanternArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M8 12c0-6 3.500-8.500 8-8.500s8 2.500 8 8.500c0 5-2 8-3.500 12h-9C10 20 8 17 8 12z" fill="#ff9f43" /><path d="M12.500 12c0-5 1.500-8.500 3.500-8.500s3.500 3.500 3.500 8.500c0 5-.8 8-1.500 12h-4c-.700-4-1.500-7-1.500-12z" fill="#ffd98a" /><rect x="11" y="24.500" width="10" height="3.500" rx="1.200" fill="#b3521f" />
  </svg>
);

/** The lantern game and Settings, in the corner of the sky card on Home. */
export function HomeAction() {
  const t = useT();
  return (
    <>
      <Link to="/play" className="sky__action sky__action--2" aria-label={t("an.game")}><LanternArt /></Link>
      <Link to="/about" className="sky__action" aria-label={t("set.title")}><GearArt /></Link>
    </>
  );
}
