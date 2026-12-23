import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { PageHead } from "../../components/PageHead";
import { IconCamera, IconChevronRight, IconHistory, IconLedger, IconPin, IconSearch, IconUnlock } from "../../components/icons";
import { DemoNotice } from "../components/DemoNotice";
import { BuyerArt, SellerArt } from "../components/RoleArt";
import { FREE_RADIUS_KM } from "../geo";
import { RETENTION_DAYS, usePremium, type Role } from "../store";
import { useTilt } from "../tilt";
import { useT } from "../../i18n";
import "./role.css";

const LOGIN: Record<Role, string> = { seller: "/premium/login/seller", customer: "/premium/login/customer" };

interface RoleCardProps {
  role: Role;
  art: ReactNode;
  title: string;
  points: { Icon: typeof IconPin; text: string }[];
  action: string;
}

function RoleCard({ role, art, title, points, action }: RoleCardProps) {
  const tilt = useTilt();
  const current = usePremium().role === role;
  const navigate = useNavigate();
  return (
    <section className={`card role-card role-card--${role} tilt${current ? " is-current" : ""}`} {...tilt}>
      {art}
      <div className="role-card__body">
        <h2 className="role-card__title">{title}</h2>
        <ul className="role-card__list">
          {points.map(({ Icon, text }) => <li key={text}><Icon aria-hidden="true" /> {text}</li>)}
        </ul>
        <button type="button" className="btn btn--primary btn--block" onClick={() => void navigate(LOGIN[role])} data-testid={`role-${role}`}>
          {action} <IconChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

export function PremiumHome() {
  const t = useT();
  return (
    <div className="premium-page">
      <PageHead eyebrow={t("role.eyebrow")} title={t("role.title")} lede={t("role.lede")} />
      <div className="role-grid">
        <RoleCard
          role="customer" art={<BuyerArt />} title={t("role.buyerTitle")} action={t("role.buyerBtn")}
          points={[
            { Icon: IconPin, text: t("role.buyer1", { km: FREE_RADIUS_KM }) },
            { Icon: IconSearch, text: t("role.buyer2") },
            { Icon: IconUnlock, text: t("role.buyer3") },
            { Icon: IconLedger, text: t("role.buyer4") }
          ]}
        />
        <RoleCard
          role="seller" art={<SellerArt />} title={t("role.sellerTitle")} action={t("role.sellerBtn")}
          points={[
            { Icon: IconCamera, text: t("role.seller1") },
            { Icon: IconPin, text: t("role.seller2") },
            { Icon: IconHistory, text: t("role.seller3", { days: RETENTION_DAYS }) }
          ]}
        />
      </div>
      <p className="card__meta">{t("role.foot")}</p>
      <DemoNotice />
    </div>
  );
}
