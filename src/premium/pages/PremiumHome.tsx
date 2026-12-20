import { useTilt } from "../tilt";
import { useNavigate } from "react-router";
import { PageHead } from "../../components/PageHead";
import { IconMap, IconStore } from "../../components/icons";
import { DemoNotice } from "../components/DemoNotice";
import { FREE_RADIUS_KM } from "../geo";
import { RETENTION_DAYS, usePremium, type Role } from "../store";
import { useT } from "../../i18n";

const LOGIN: Record<Role, string> = { seller: "/premium/login/seller", customer: "/premium/login/customer" };

export function PremiumHome() {
  const tilt = useTilt();
  const { role } = usePremium();
  const navigate = useNavigate();
  const t = useT();
  const go = (r: Role) => void navigate(LOGIN[r]);
  return (
    <div className="premium-page">
      <DemoNotice />
      <PageHead eyebrow={t("role.eyebrow")} title={t("role.title")} lede={t("role.lede")} />
      <div className="role-grid">
        <section className={`card hud role-card tilt${role === "customer" ? " is-current" : ""}`} {...tilt}>
          <IconMap className="role-card__icon" aria-hidden="true" />
          <h2 className="card__title">{t("role.buyerTitle")}</h2>
          <ul className="role-card__list">
            <li>{t("role.buyer1", { km: FREE_RADIUS_KM })}</li>
            <li>{t("role.buyer2")}</li>
            <li>{t("role.buyer3")}</li>
            <li>{t("role.buyer4")}</li>
          </ul>
          <button type="button" className="btn btn--primary btn--block" onClick={() => go("customer")} data-testid="role-customer">
            {t("role.buyerBtn")}
          </button>
        </section>
        <section className={`card hud role-card tilt${role === "seller" ? " is-current" : ""}`} {...tilt}>
          <IconStore className="role-card__icon" aria-hidden="true" />
          <h2 className="card__title">{t("role.sellerTitle")}</h2>
          <ul className="role-card__list">
            <li>{t("role.seller1")}</li>
            <li>{t("role.seller2")}</li>
            <li>{t("role.seller3", { days: RETENTION_DAYS })}</li>
          </ul>
          <button type="button" className="btn btn--primary btn--block" onClick={() => go("seller")} data-testid="role-seller">
            {t("role.sellerBtn")}
          </button>
        </section>
      </div>
      <p className="card__meta">{t("role.foot")}</p>
    </div>
  );
}
