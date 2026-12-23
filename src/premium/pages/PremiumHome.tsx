import type { ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { PageHead } from "../../components/PageHead";
import { IconCamera, IconChevronRight, IconHistory, IconLedger, IconPin, IconSearch, IconUnlock } from "../../components/icons";
import { LoginTicket } from "../auth/LoginTicket";
import { DemoNotice } from "../components/DemoNotice";
import { BuyerArt, SellerArt } from "../components/RoleArt";
import { FREE_RADIUS_KM } from "../geo";
import { RETENTION_DAYS, usePremium, type Role } from "../store";
import { useApiRuntime } from "../../api/context";
import { useTilt } from "../tilt";
import { useT } from "../../i18n";
import "./role.css";

interface RoleCardProps {
  role: Role;
  art: ReactNode;
  title: string;
  points: { Icon: typeof IconPin; text: string }[];
  action: string;
  onOpen: () => void;
}

function RoleCard({ role, art, title, points, action, onOpen }: RoleCardProps) {
  const tilt = useTilt();
  const current = usePremium().role === role;
  return (
    <section className={`card role-card role-card--${role} tilt${current ? " is-current" : ""}`} {...tilt}>
      {art}
      <div className="role-card__body">
        <h2 className="role-card__title">{title}</h2>
        <ul className="role-card__list">
          {points.map(({ Icon, text }) => <li key={text}><Icon aria-hidden="true" /> {text}</li>)}
        </ul>
        <button type="button" className="btn btn--primary btn--block" aria-haspopup="dialog" onClick={onOpen} data-testid={`role-${role}`}>
          {action} <IconChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/**
 * The login popup is held in the address (?login=seller), so the phone's Back
 * button closes it and a link can open it directly.
 */
export function PremiumHome() {
  const t = useT();
  const { mode } = useApiRuntime();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const openedHere = (useLocation().state as { popup?: boolean } | null)?.popup === true;
  const asked = params.get("login");
  const login: Role | null = asked === "customer" || asked === "seller" ? asked : null;
  const open = (r: Role) => setParams({ login: r }, { state: { popup: true } });
  const close = () => {
    if (openedHere) void navigate(-1);
    else setParams({}, { replace: true });
  };
  return (
    <div className="premium-page">
      <PageHead eyebrow={t("role.eyebrow")} title={t("role.title")} lede={t("role.lede")} />
      <div className="role-grid">
        <RoleCard
          role="customer" art={<BuyerArt />} title={t("role.buyerTitle")} action={t("role.buyerBtn")} onOpen={() => open("customer")}
          points={[
            { Icon: IconPin, text: t("role.buyer1", { km: FREE_RADIUS_KM }) },
            { Icon: IconSearch, text: t("role.buyer2") },
            { Icon: IconUnlock, text: t("role.buyer3") },
            { Icon: IconLedger, text: t("role.buyer4") }
          ]}
        />
        <RoleCard
          role="seller" art={<SellerArt />} title={t("role.sellerTitle")} action={t("role.sellerBtn")} onOpen={() => open("seller")}
          points={[
            { Icon: IconCamera, text: t("role.seller1") },
            { Icon: IconPin, text: t("role.seller2") },
            { Icon: IconHistory, text: t("role.seller3", { days: RETENTION_DAYS }) }
          ]}
        />
      </div>
      <p className="card__meta">{t("role.foot")}</p>
      {mode === "mock" ? <p className="card__meta role-admin"><Link to="/premium/admin">Practice admin screen</Link></p> : null}
      <DemoNotice />
      {login ? <LoginTicket role={login} onRole={(r) => setParams({ login: r }, { replace: true, state: { popup: openedHere } })} onClose={close} /> : null}
    </div>
  );
}
