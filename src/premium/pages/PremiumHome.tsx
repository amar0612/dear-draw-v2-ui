import type { ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { IconChevronRight } from "../../components/icons";
import { LoginTicket } from "../auth/LoginTicket";
import { DemoNotice } from "../components/DemoNotice";
import { PerkIcon } from "../components/PerkIcon";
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
  perks: { icon: string; text: string }[];
  action: string;
  login: string;
  onOpen: () => void;
}

function RoleCard({ role, art, title, perks, action, login, onOpen }: RoleCardProps) {
  const tilt = useTilt();
  const current = usePremium().role === role;
  return (
    <section className={`card role-card role-card--${role} tilt${current ? " is-current" : ""}`} {...tilt}>
      {art}
      <div className="role-card__body">
        <h2 className="role-card__title">{title}</h2>
        <ul className="role-card__list">
          {perks.map(({ icon, text }) => <li key={text}><PerkIcon name={icon} /> <span>{text}</span></li>)}
        </ul>
        <button type="button" className="gate" aria-haspopup="dialog" onClick={onOpen} data-testid={`role-${role}`}>
          <span className="gate__bars" aria-hidden="true" />
          <span className="gate__text"><b>{action}</b> <small>{login}</small></span>
          <span className="gate__go" aria-hidden="true"><IconChevronRight /></span>
        </button>
      </div>
    </section>
  );
}

/** The lit sign over the entrance. */
function Marquee() {
  const t = useT();
  return (
    <header className="marquee">
      <svg className="marquee__rays" viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <path key={i} d="M180 100L168 -160H192Z" fill="#ffd98a" opacity="0.09" transform={`rotate(${i * 20} 180 100)`} />)}</svg>
      <div className="marquee__sign">
        <svg className="marquee__bulbs" aria-hidden="true"><rect x="7" y="7" rx="19" /><rect x="7" y="7" rx="19" /></svg>
        <svg className="marquee__crown" viewBox="0 0 84 50" aria-hidden="true"><defs><linearGradient id="mq-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset="0.500" stopColor="#e2a63a" /><stop offset="1" stopColor="#fff0b0" /></linearGradient></defs><path d="M10 40L4 14L23 25L42 4L61 25L80 14L74 40Z" fill="url(#mq-gold)" stroke="#8a5a10" strokeWidth="1.500" strokeLinejoin="round" /><rect x="10" y="40" width="64" height="8" rx="3" fill="url(#mq-gold)" stroke="#8a5a10" strokeWidth="1.500" /><circle cx="42" cy="28" r="5" fill="#e0315f" /><circle cx="23" cy="33" r="3.500" fill="#27b6d6" /><circle cx="61" cy="33" r="3.500" fill="#27b6d6" /><circle cx="4" cy="13" r="3.500" fill="#fff3c4" /><circle cx="42" cy="4" r="4" fill="#fff3c4" /><circle cx="80" cy="13" r="3.500" fill="#fff3c4" /></svg>
        <p><small>Dear Draw</small> <b>{t("role.eyebrow")}</b></p>
      </div>
      <h1>{t("role.title")}</h1>
      <p className="marquee__lede">{t("role.lede")}</p>
    </header>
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
      <Marquee />
      <div className="role-grid">
        <RoleCard
          role="customer" art={<BuyerArt />} title={t("role.buyerTitle")} action={t("role.buyerGo")} login={t("role.buyerBtn")} onOpen={() => open("customer")}
          perks={[
            { icon: "near", text: t("role.buyer1", { km: FREE_RADIUS_KM }) },
            { icon: "find", text: t("role.buyer2") },
            { icon: "unlock", text: t("role.buyer3") },
            { icon: "ledger", text: t("role.buyer4") }
          ]}
        />
        <RoleCard
          role="seller" art={<SellerArt />} title={t("role.sellerTitle")} action={t("role.sellerGo")} login={t("role.sellerBtn")} onOpen={() => open("seller")}
          perks={[
            { icon: "scan", text: t("role.seller1") },
            { icon: "live", text: t("role.seller2") },
            { icon: "shop", text: t("role.seller4") },
            { icon: "records", text: t("role.seller3", { days: RETENTION_DAYS }) }
          ]}
        />
      </div>
      <p className="card__meta role-foot">{t("role.foot")}</p>
      {mode === "mock" ? <p className="card__meta role-admin"><Link to="/premium/admin">Practice admin screen</Link></p> : null}
      <DemoNotice />
      {login ? <LoginTicket role={login} onRole={(r) => setParams({ login: r }, { replace: true, state: { popup: openedHere } })} onClose={close} /> : null}
    </div>
  );
}
