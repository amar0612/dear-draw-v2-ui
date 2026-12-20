import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useApiRuntime } from "../../api/context";
import { PageHead } from "../../components/PageHead";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { DEFAULT_PRICE, formatRupees, periodRange, round2, type Period } from "../../ledger/domain";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { Sheet } from "../components/Sheet";
import { addDays, drawInstant, istDate, nextSlot, nextDrawDate, SLOTS } from "../draws";
import { SERIES_COUNTS, SLOT_LABEL, batchCount, sampleReceipt, type DrawSlot } from "../receipt";
import { ReceiptUploadSheet } from "../../seller/ReceiptUploadSheet";
import { usePremium } from "../store";
import {
  balances,
  bundleOutcome,
  bundlesCsv,
  changedAfterDraw,
  drawIdOfBundle,
  numbersIn,
  pad5,
  parseAmount,
  parseBundle,
  shopTotals,
  ticketsIn,
  unsoldLoss,
  type Bundle,
  type BundleInput,
  type BundleOutcome,
  type PartyBalance,
  type PartyKind
} from "../../seller/domain";
import { downloadText } from "../../seller/download";
import { SHOP_SAMPLE_PREFIX, sampleShopLedger } from "../../seller/sample";
import { shopLedgerStore, useShopLedger } from "../../seller/store";
import { useShopResults } from "../../seller/useShopResults";
import "../../seller/shop-ledger.css";

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const drawAt = (b: Pick<Bundle, "date" | "slot">) => drawInstant(b.date, b.slot);
const signed = (n: number) => (n > 0 ? `+${formatRupees(n)}` : formatRupees(n));
const tone = (n: number) => (n > 0 ? "sl-pos" : n < 0 ? "sl-neg" : "");
const rangeLabel = (b: Pick<Bundle, "from" | "to">) => (b.to > b.from ? `${pad5(b.from)}–${pad5(b.to)}` : pad5(b.from));

/* ---------- Page ---------- */

export function ShopLedgerPage() {
  const now = useNow(60_000).getTime();
  const today = istDate(now);
  const { api, mode } = useApiRuntime();
  const { bundles, credit } = useShopLedger();
  const { seller } = usePremium();
  const { results, loading, error } = useShopResults(bundles);
  const [period, setPeriod] = useState<Period>("day");
  const [date, setDate] = useState(today);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // Old bundles go quietly; the page says they are kept 45 days.
  useEffect(() => void shopLedgerStore().purge(today), [today]);

  const rows = useMemo(() => bundles.map((b) => bundleOutcome(b, results.get(drawIdOfBundle(b)))), [bundles, results]);
  const [first, last] = periodRange(period, date);
  const inPeriod = rows.filter((r) => r.bundle.date >= first && r.bundle.date <= last);
  const t = shopTotals(inPeriod);
  const upcoming = rows.filter((r) => drawAt(r.bundle) > now).sort((a, b) => drawAt(a.bundle) - drawAt(b.bundle));
  const nextAt = upcoming[0] ? drawAt(upcoming[0].bundle) : null;
  const dueNext = upcoming.filter((r) => drawAt(r.bundle) === nextAt);
  const toConfirm = rows.filter((r) => r.firstToConfirm);
  const imported = new Set(bundles.map((b) => b.deskId).filter(Boolean));
  const deskNew = seller.batches.filter((b) => !imported.has(b.id));
  const hasSample = bundles.some((b) => b.id.startsWith(SHOP_SAMPLE_PREFIX));
  const openRow = rows.find((r) => r.bundle.id === open) ?? null;

  const groups = new Map<string, BundleOutcome[]>();
  for (const r of [...inPeriod].sort((a, b) => drawAt(b.bundle) - drawAt(a.bundle) || a.bundle.from - b.bundle.from)) {
    const k = `${r.bundle.date}|${r.bundle.slot}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  async function loadSample() {
    setNote("Loading sample stock…");
    try {
      const { data } = await api.listResults({ from: addDays(today, -6), to: today, limit: 100 });
      const slot = nextSlot(now);
      shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, sampleShopLedger(data, { date: nextDrawDate(slot, now), slot }, today));
      setPeriod("week");
      setDate(today);
      setNote(`Added sample stock for ${data.length} draws, plus sample credit.`);
    } catch {
      setNote("Could not load the demo results.");
    }
  }

  function importDesk() {
    const at = new Date().toISOString();
    shopLedgerStore().addBundles(
      deskNew.map((d) => ({
        id: newId(), date: d.drawDate, slot: d.slot, series: d.series, perNumber: d.perNumber, from: d.from, to: d.to,
        buyPrice: 0, sellPrice: DEFAULT_PRICE, supplier: "From desk stock", paid: "now", unsold: {}, deskId: d.id, addedAt: at
      }))
    );
    setNote(`Imported ${deskNew.length} bundle${deskNew.length === 1 ? "" : "s"} from the seller desk. Add the buying price and supplier to each.`);
  }

  function exportCsv() {
    const ok = downloadText(`shop-ledger-${first}-to-${last}.csv`, bundlesCsv([...inPeriod].sort((a, b) => a.bundle.date.localeCompare(b.bundle.date))));
    setNote(ok ? "CSV saved." : "This browser could not save the file.");
  }

  return (
    <div className="premium-page sl">
      <DemoNotice />
      <DashboardTabs side="seller" />
      <PageHead
        eyebrow="Premium · Seller"
        title="Shop ledger"
        lede="Your stock, sales, returns, winners and credit in one place. Kept on this phone only; bundles are deleted 45 days after their draw."
      />

      <nav className="sl-jump" aria-label="On this page">
        <span className="hud-label">On this page</span>
        <div className="sl-jump__list">
          {[
            ...(dueNext.length ? [["sl-sec-due", "Before the draw"]] : []),
            ["sl-sec-summary", "Profit and loss"],
            ["sl-sec-add", "Add stock"],
            ["sl-sec-bundles", "Your stock"],
            ["sl-sec-credit", "Credit"]
          ].map(([id = "", label]) => (
            <button key={id} type="button" className="chip" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      {dueNext.length ? (
        <section className="card hud sl-due" id="sl-sec-due" aria-labelledby="sl-due-title" data-testid="sl-due">
          <p className="hud-label">Before the draw · {dueNext[0] ? `${SLOT_LABEL[dueNext[0].bundle.slot]} · ${formatDrawDate(dueNext[0].bundle.date, "short")}` : ""}</p>
          <h2 className="card__title" id="sl-due-title">Mark returned and unsold</h2>
          <p className="card__meta">Return what you can't sell before the draw for a refund. Tickets kept unsold are your loss, but any prize on them is yours. Everything else counts as sold.</p>
          <ul className="sl-list">
            {dueNext.map((r) => (
              <li key={r.bundle.id}>
                <BundleRow r={r} onOpen={() => setOpen(r.bundle.id)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {toConfirm.length ? (
        <section className="card sl-alert" role="status" data-testid="sl-confirm">
          <strong>1st-prize number in your stock.</strong> Tell the ledger whether you hold the winning series:
          <ul className="sl-list">
            {toConfirm.map((r) => (
              <li key={r.bundle.id}>
                <button type="button" className="sl-link" onClick={() => setOpen(r.bundle.id)}>
                  {SLOT_LABEL[r.bundle.slot]} · {formatDrawDate(r.bundle.date, "short")} · {r.firstToConfirm?.series} {r.firstToConfirm?.number} →
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card hud" id="sl-sec-summary" aria-labelledby="sl-sum-title" data-testid="sl-summary">
        <p className="hud-label">Summary</p>
        <div className="sl-head">
          <h2 className="card__title" id="sl-sum-title">Profit and loss</h2>
          <div className="sl-seg" role="group" aria-label="Period">
            {(["day", "week", "month"] as const).map((p) => (
              <button key={p} type="button" className="chip" aria-pressed={period === p} onClick={() => setPeriod(p)}>
                {p === "day" ? "Day" : p === "week" ? "Week" : "Month"}
              </button>
            ))}
          </div>
        </div>
        <label className="sl-date">
          <span className="visually-hidden">Date</span>
          <input type="date" className="input" value={date} max={addDays(today, 7)} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <span className="card__meta">{first === last ? formatDrawDate(first) : `${formatDrawDate(first, "short")} – ${formatDrawDate(last, "short")}`}</span>
        </label>
        <p className="sl-hint">How much you made. Pick Day, Week or Month and a date.</p>
        <div className="sl-profit">
          <span className="hud-label">Profit</span>
          <b className={`sl-profit__value ${tone(t.profit)}`} data-testid="sl-profit">{signed(t.profit)}</b>
          <span className="card__meta">Sales − cost + refunds + prizes on winning tickets you kept unsold</span>
        </div>
        <dl className="sl-stats">
          <Stat label="Received" value={`${t.tickets}`} />
          <Stat label="Sold" value={`${t.sold}`} />
          <Stat label="Returned" value={`${t.returned}`} />
          <Stat label="Kept unsold" value={`${t.unsold}`} tone={t.unsold > 0 ? "sl-neg" : ""} />
          <Stat label="Sales" value={formatRupees(t.sales)} />
          <Stat label="Cost" value={formatRupees(t.cost)} />
          <Stat label="Refunds" value={formatRupees(t.refund)} />
          <Stat label="Unsold wins" value={t.unsoldWinners ? signed(t.unsoldWinNet) : formatRupees(0)} tone={t.unsoldWinNet > 0 ? "sl-pos" : ""} />
        </dl>
        {t.unsoldWinners > 0 ? (
          <p className="card__meta" data-testid="sl-unsold-wins">
            {t.unsoldWinners} ticket{t.unsoldWinners === 1 ? "" : "s"} you kept unsold won {formatRupees(t.unsoldPrizes)}. After their ticket price, that is {signed(t.unsoldWinNet)} for you.
          </p>
        ) : null}
        {t.unsoldLosers > 0 ? (
          <p className="card__meta" data-testid="sl-unsold-loss">
            {t.unsoldLosers} ticket{t.unsoldLosers === 1 ? "" : "s"} kept unsold did not win and cost you {formatRupees(unsoldLoss(inPeriod))}. Return tickets before the draw to get the money back.
          </p>
        ) : null}
        {t.soldPrizes > 0 ? (
          <p className="card__meta" data-testid="sl-sold-prizes">
            Your buyers won {formatRupees(t.soldPrizes)} on {t.winningSold} ticket{t.winningSold === 1 ? "" : "s"} you sold.
          </p>
        ) : null}
        {loading ? <p className="card__meta">Checking results…</p> : error ? <p className="card__meta">Results could not be loaded; winners will show when they can.</p> : null}
      </section>

      <section className="card hud" id="sl-sec-add" aria-labelledby="sl-add-title">
        <p className="hud-label">Stock received</p>
        <h2 className="card__title" id="sl-add-title">Add stock</h2>
        <p className="sl-hint">Upload a photo of the agency receipt and check it, or type a bundle by hand. Download your records as CSV.</p>
        <div className="sl-actions">
          <button type="button" className="btn btn--primary" onClick={() => setUploading(true)} data-testid="sl-upload">Upload receipt</button>
          <button type="button" className="btn" onClick={() => setAdding(true)} data-testid="sl-add">Add by hand</button>
          {deskNew.length ? <button type="button" className="btn" onClick={importDesk} data-testid="sl-import">Import {deskNew.length} from desk</button> : null}
          {inPeriod.length ? <button type="button" className="btn" onClick={exportCsv}>Export CSV</button> : null}
          {mode === "mock" ? <button type="button" className="btn btn--ghost" onClick={() => void loadSample()} data-testid="sl-sample">{hasSample ? "Reload sample" : "Try sample stock"}</button> : null}
        </div>
        {note ? <p className="sl-note" role="status">{note}</p> : null}
      </section>

      <section className="section" id="sl-sec-bundles" aria-labelledby="sl-bundles-title">
        <div className="sl-intro">
          <p className="hud-label">Bundles</p>
          <h2 className="section__title" id="sl-bundles-title">Your stock</h2>
          <p className="sl-hint">Grouped by draw. Tap a bundle to mark returned and unsold tickets, see its winners, or change prices.</p>
        </div>
        {groups.size === 0 ? (
          <p className="card card--flat card__meta" data-testid="sl-empty">No stock in this period. Upload an agency receipt, add a bundle by hand, or import from the seller desk.</p>
        ) : (
          [...groups.entries()].map(([k, rs]) => {
            const [d = "", s = "1pm"] = k.split("|");
            const gt = shopTotals(rs);
            return (
              <div key={k} className="sl-group">
                <h3 className="sl-group__title">
                  {SLOT_LABEL[s as DrawSlot]} · {formatDrawDate(d, "short")}
                  <span className={tone(gt.profit)}>{rs.every((r) => r.status === "waiting") ? "Waiting" : signed(gt.profit)}</span>
                </h3>
                <ul className="sl-list">
                  {rs.map((r) => (
                    <li key={r.bundle.id}>
                      <BundleRow r={r} onOpen={() => setOpen(r.bundle.id)} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </section>

      <CreditSection bundles={bundles} credit={credit} today={today} />

      {openRow ? <BundleSheet r={openRow} now={now} onClose={() => setOpen(null)} /> : null}
      {uploading ? (
        <ReceiptUploadSheet
          existing={bundles}
          sampleText={mode === "mock" ? sampleReceipt((sl) => nextDrawDate(sl, now)) : undefined}
          onClose={() => setUploading(false)}
          onAdded={(n) => { setUploading(false); setNote(n); setPeriod("week"); setDate(today); }}
        />
      ) : null}
      {adding ? <AddBundleSheet today={today} now={now} onClose={() => setAdding(false)} onAdded={(n) => { setAdding(false); setNote(n); }} /> : null}
    </div>
  );
}

function Stat({ label, value, tone: tn = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="sl-stat">
      <dt>{label}</dt>
      <dd className={tn}>{value}</dd>
    </div>
  );
}

function BundleRow({ r, onOpen }: { r: BundleOutcome; onOpen: () => void }) {
  const b = r.bundle;
  const won = r.wins.length > 0;
  return (
    <button type="button" className="sl-row" onClick={onOpen} data-testid="sl-bundle">
      <span className="sl-row__main">
        <span className="sl-row__nums">{b.series} · {rangeLabel(b)}</span>
        <span className="sl-row__meta">
          {r.tickets} tickets ({b.to - b.from + 1} × {b.perNumber}) · {b.supplier}
          {b.paid === "credit" ? " · on credit" : ""}
        </span>
      </span>
      <span className="sl-row__side">
        {r.returned ? <span className="sl-pill sl-pill--ret">{r.returned} returned</span> : null}
        <span className={`sl-pill${r.unsold ? " sl-pill--loss" : ""}`}>{r.unsold} unsold</span>
        {r.status === "waiting" ? null : won ? (
          <span className="sl-pill sl-pill--won">{r.wins.reduce((s, w) => s + w.sold + w.unsold, 0)} won</span>
        ) : (
          <span className="sl-pill sl-pill--muted">No win</span>
        )}
      </span>
    </button>
  );
}

/* ---------- Bundle detail: unsold, winners, money ---------- */

function BundleSheet({ r, now, onClose }: { r: BundleOutcome; now: number; onClose: () => void }) {
  const b = r.bundle;
  const [pick, setPick] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const after = drawAt(b) <= now;
  const flagged = changedAfterDraw(b, drawAt);
  const ret = b.returned ?? {};
  const setCounts = (num: string, next: { unsold?: number; returned?: number }) =>
    shopLedgerStore().updateBundle(b.id, (x) => {
      const at = new Date().toISOString();
      const curR = x.returned?.[num] ?? 0;
      // Returns lock at draw time.
      const r = after ? curR : Math.max(0, Math.min(next.returned ?? curR, x.perNumber));
      const u = Math.max(0, Math.min(next.unsold ?? x.unsold[num] ?? 0, x.perNumber - r));
      const unsold = Object.fromEntries(Object.entries(x.unsold).filter(([k]) => k !== num));
      const returned = Object.fromEntries(Object.entries(x.returned ?? {}).filter(([k]) => k !== num));
      if (u > 0) unsold[num] = u;
      if (r > 0) returned[num] = r;
      return { ...x, unsold, returned, unsoldAt: at, ...(r !== curR ? { returnedAt: at } : {}) };
    });
  const setAll = (mode: "unsold" | "sold" | "return") =>
    shopLedgerStore().updateBundle(b.id, (x) => {
      const at = new Date().toISOString();
      if (mode === "return") {
        // Everything kept unsold goes back to the agency.
        const returned = { ...(x.returned ?? {}) };
        for (const [k, v] of Object.entries(x.unsold)) returned[k] = Math.min(x.perNumber, (returned[k] ?? 0) + v);
        return { ...x, returned, unsold: {}, unsoldAt: at, returnedAt: at };
      }
      const r = x.returned ?? {};
      const unsold = mode === "unsold" ? Object.fromEntries(numbersIn(x).map((n) => [pad5(n), x.perNumber - (r[pad5(n)] ?? 0)]).filter(([, v]) => (v as number) > 0)) : {};
      return { ...x, unsoldAt: at, unsold };
    });
  const pickU = pick ? (b.unsold[pick] ?? 0) : 0;
  const pickR = pick ? (ret[pick] ?? 0) : 0;

  return (
    <Sheet title={`${b.series} · ${rangeLabel(b)}`} eyebrow={`${SLOT_LABEL[b.slot]} · ${formatDrawDate(b.date, "short")}`} onClose={onClose} testId="sl-sheet">
      <div className="sl-sheet">
        <dl className="sl-stats">
          <Stat label="Tickets" value={`${r.tickets}`} />
          <Stat label="Sold" value={`${r.sold}`} />
          <Stat label="Returned" value={`${r.returned}`} />
          <Stat label="Kept unsold" value={`${r.unsold}`} tone={r.unsold ? "sl-neg" : ""} />
          <Stat label="Cost" value={formatRupees(r.cost)} />
          <Stat label="Refund" value={formatRupees(r.refund)} />
          <Stat label="Sales" value={formatRupees(r.sales)} />
          <Stat label="Profit" value={r.status === "waiting" ? "Waiting" : signed(r.profit)} tone={r.status === "waiting" ? "" : tone(r.profit)} />
        </dl>
        <p className="card__meta">
          {b.perNumber} series of each number from {b.series} · buy {formatRupees(b.buyPrice)}, sell {formatRupees(b.sellPrice)} · {b.supplier}{b.paid === "credit" ? " (on credit)" : ""}
        </p>
        {b.buyPrice === 0 ? <p className="sl-alert">Buying price is ₹0. Edit the bundle to add it, or the profit will be too high.</p> : null}

        {r.firstToConfirm ? (
          <div className="sl-alert" data-testid="sl-first">
            <p><strong>{r.firstToConfirm.number} is the 1st-prize number</strong> (series {r.firstToConfirm.series}). Do you hold that series?</p>
            <div className="sl-actions">
              <button type="button" className="btn btn--primary" onClick={() => shopLedgerStore().updateBundle(b.id, (x) => ({ ...x, first: { held: true, unsold: false } }))}>Yes, sold it</button>
              <button type="button" className="btn" onClick={() => shopLedgerStore().updateBundle(b.id, (x) => ({ ...x, first: { held: true, unsold: true } }))}>Yes, kept unsold</button>
              <button type="button" className="btn" onClick={() => shopLedgerStore().updateBundle(b.id, (x) => ({ ...x, first: { held: true, unsold: false, returned: true } }))}>Yes, returned</button>
              <button type="button" className="btn btn--ghost" onClick={() => shopLedgerStore().updateBundle(b.id, (x) => ({ ...x, first: { held: false, unsold: false } }))}>No</button>
            </div>
          </div>
        ) : b.first ? (
          <p className="card__meta">1st-prize series: {b.first.held ? (b.first.returned ? "held, returned to the agency" : b.first.unsold ? "held, kept unsold" : "held, sold") : "not held"}. <button type="button" className="sl-link" onClick={() => shopLedgerStore().updateBundle(b.id, (x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== "first")) as Bundle)}>Change</button></p>
        ) : null}

        {r.wins.length ? (
          <div>
            <h3 className="sl-sub">Winners{r.provisional ? " · result not yet verified" : ""}</h3>
            <p className="sl-hint">Prizes on tickets kept unsold are yours, on sold tickets your buyers', on returned tickets the agency's.</p>
            <ul className="sl-wins" data-testid="sl-wins">
              {r.wins.map((w) => (
                <li key={`${w.number}-${w.tierId}`}>
                  <span className="sl-mono">{w.number}</span>
                  <span>{w.tierLabel} · {formatRupees(w.each)} each</span>
                  <span>
                    {[
                      w.unsold ? (
                        <b key="u" className="sl-pos">
                          {w.unsold} kept unsold: {formatRupees(w.unsold * w.each)} − {formatRupees(w.unsold * b.buyPrice)} ticket price = {signed(round2(w.unsold * (w.each - b.buyPrice)))} yours
                        </b>
                      ) : null,
                      w.sold ? <span key="s">{w.sold} sold</span> : null,
                      w.returned ? <span key="r" className="sl-muted">{w.returned} returned: agency's</span> : null
                    ].filter(Boolean).flatMap((x, i) => (i ? [" · ", x] : [x]))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : r.status === "done" ? (
          <p className="card__meta">No winning numbers in this bundle.</p>
        ) : null}

        <div>
          <h3 className="sl-sub">Returned and unsold</h3>
          {after ? (
            <p className="card__meta" data-testid="sl-locked">Returns are locked: the draw has happened{r.returned ? ` (${r.returned} returned, refund ${formatRupees(r.refund)})` : ""}.</p>
          ) : (
            <p className="card__meta">Tap a number. <b>Returned</b> tickets go back to the agency for a refund. <b>Kept unsold</b> tickets are your loss, but prizes on them are yours. The rest count as sold.</p>
          )}
          {flagged ? <p className="sl-alert" data-testid="sl-flag">Unsold counts were changed after the draw.</p> : null}
          <div className="sl-grid" role="group" aria-label="Numbers">
            {numbersIn(b).map((n) => {
              const num = pad5(n);
              const u = b.unsold[num] ?? 0;
              const rn = ret[num] ?? 0;
              return (
                <button key={num} type="button" className={`sl-num${u ? " has-unsold" : ""}${rn ? " has-returned" : ""}${pick === num ? " is-picked" : ""}`} aria-pressed={pick === num} onClick={() => setPick(pick === num ? null : num)} aria-label={`${num}${rn ? `, ${rn} returned` : ""}${u ? `, ${u} kept unsold` : ""}`}>
                  <span className="sl-mono">{num}</span>
                  {rn ? <span className="sl-num__badge sl-num__badge--ret">{rn}R</span> : null}
                  {u ? <span className="sl-num__badge">{u}</span> : null}
                </button>
              );
            })}
          </div>
          {pick ? (
            <div className="sl-steppers" data-testid="sl-stepper">
              <p className="sl-mono sl-steppers__num">{pick} · {b.perNumber - pickR - pickU} of {b.perNumber} sold</p>
              <div className="sl-stepper">
                <span>Returned</span>
                <button type="button" className="btn" aria-label="One fewer returned" onClick={() => setCounts(pick, { returned: pickR - 1 })} disabled={after || pickR <= 0}>−</button>
                <b aria-live="polite">{pickR}</b>
                <button type="button" className="btn" aria-label="One more returned" onClick={() => setCounts(pick, { returned: pickR + 1, unsold: Math.max(0, pickU - 1) })} disabled={after || pickR >= b.perNumber}>+</button>
              </div>
              <div className="sl-stepper">
                <span>Kept unsold</span>
                <button type="button" className="btn" aria-label="One fewer unsold" onClick={() => setCounts(pick, { unsold: pickU - 1 })} disabled={pickU <= 0}>−</button>
                <b aria-live="polite">{pickU}</b>
                <button type="button" className="btn" aria-label="One more unsold" onClick={() => setCounts(pick, { unsold: pickU + 1 })} disabled={pickR + pickU >= b.perNumber}>+</button>
              </div>
            </div>
          ) : null}
          <div className="sl-actions">
            {!after && r.unsold ? <button type="button" className="btn" onClick={() => setAll("return")} data-testid="sl-return-all">Return all {r.unsold} unsold</button> : null}
            <button type="button" className="btn btn--ghost" onClick={() => setAll("unsold")}>All unsold</button>
            <button type="button" className="btn btn--ghost" onClick={() => setAll("sold")}>All sold</button>
          </div>
          {r.returned && b.paid === "now" ? (
            <label className="sl-rc-ack">
              <input type="checkbox" checked={!!b.refundReceived} onChange={(e) => shopLedgerStore().updateBundle(b.id, (x) => ({ ...x, refundReceived: e.target.checked }))} data-testid="sl-refund-received" />
              Refund of {formatRupees(r.refund)} received from {b.supplier}
            </label>
          ) : r.returned ? (
            <p className="card__meta">Refund {formatRupees(r.refund)} is taken off what you owe {b.supplier}.</p>
          ) : null}
        </div>

        <EditPrices b={b} />

        <div className="sl-actions sl-danger">
          {sure ? (
            <>
              <span>Delete this bundle?</span>
              <button type="button" className="btn" onClick={() => { shopLedgerStore().removeBundle(b.id); onClose(); }}>Delete</button>
              <button type="button" className="btn btn--ghost" onClick={() => setSure(false)}>Keep</button>
            </>
          ) : (
            <button type="button" className="btn btn--ghost" onClick={() => setSure(true)}>Delete bundle</button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function EditPrices({ b }: { b: Bundle }) {
  const [buy, setBuy] = useState(String(b.buyPrice));
  const [sell, setSell] = useState(String(b.sellPrice));
  const [supplier, setSupplier] = useState(b.supplier);
  const [paid, setPaid] = useState(b.paid);
  const [refund, setRefund] = useState(b.refundPrice === undefined ? "" : String(b.refundPrice));
  const [msg, setMsg] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const bp = Number(buy);
    const sp = Number(sell);
    if (!buy.trim() || !Number.isFinite(bp) || bp < 0 || !sell.trim() || !Number.isFinite(sp) || sp < 0) return setMsg("Enter both prices.");
    if (!supplier.trim()) return setMsg("Enter the supplier.");
    const rp = refund.trim() ? Number(refund) : undefined;
    if (rp !== undefined && (!Number.isFinite(rp) || rp < 0)) return setMsg("Refund must be a price per ticket, or empty for the buying price.");
    shopLedgerStore().updateBundle(b.id, (x) => {
      const next: Bundle = { ...x, buyPrice: bp, sellPrice: sp, supplier: supplier.trim().slice(0, 40), paid };
      if (rp === undefined) delete next.refundPrice;
      else next.refundPrice = rp;
      return next;
    });
    setMsg("Saved.");
  };
  return (
    <form className="sl-form" onSubmit={save} noValidate>
      <h3 className="sl-sub">Prices and supplier</h3>
      <p className="sl-hint">Fix the buying or selling price, the refund for returned tickets, the supplier, or how you paid.</p>
      <div className="sl-form__grid">
        <Field label="Buy ₹/ticket"><input className="input" inputMode="decimal" value={buy} onChange={(e) => setBuy(e.target.value)} /></Field>
        <Field label="Sell ₹/ticket"><input className="input" inputMode="decimal" value={sell} onChange={(e) => setSell(e.target.value)} /></Field>
        <Field label="Refund ₹/returned ticket" wide><input className="input" inputMode="decimal" value={refund} placeholder={`${b.buyPrice} (buying price)`} onChange={(e) => setRefund(e.target.value)} /></Field>
        <Field label="Supplier" wide><input className="input" value={supplier} maxLength={40} onChange={(e) => setSupplier(e.target.value)} /></Field>
        <PaidSwitch value={paid} onChange={setPaid} />
      </div>
      <div className="sl-actions">
        <button type="submit" className="btn">Save</button>
        {msg ? <span className="card__meta" role="status">{msg}</span> : null}
      </div>
    </form>
  );
}

/* ---------- Add bundle ---------- */

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`field${wide ? " sl-wide" : ""}`}>
      <span className="field__label">{label}</span>
      {children}
    </label>
  );
}

function PaidSwitch({ value, onChange }: { value: "now" | "credit"; onChange: (v: "now" | "credit") => void }) {
  return (
    <div className="field sl-wide">
      <span className="field__label">Payment to supplier</span>
      <div className="sl-seg" role="group" aria-label="Payment to supplier">
        <button type="button" className="chip" aria-pressed={value === "now"} onClick={() => onChange("now")}>Paid</button>
        <button type="button" className="chip" aria-pressed={value === "credit"} onClick={() => onChange("credit")}>On credit</button>
      </div>
    </div>
  );
}

function AddBundleSheet({ today, now, onClose, onAdded }: { today: string; now: number; onClose: () => void; onAdded: (note: string) => void }) {
  const slot0 = nextSlot(now);
  const [f, setF] = useState<BundleInput>({ date: nextDrawDate(slot0, now), slot: slot0, series: "", perNumber: "5", from: "", to: "", buyPrice: "", sellPrice: String(DEFAULT_PRICE), supplier: "", paid: "now" });
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<BundleInput>) => setF((x) => ({ ...x, ...p }));
  const parsed = parseBundle(f);
  const preview = typeof parsed === "string" ? null : parsed;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typeof parsed === "string") return setErr(parsed);
    shopLedgerStore().addBundles([{ ...parsed, id: newId(), unsold: {}, addedAt: new Date().toISOString() }]);
    onAdded(`Added ${ticketsIn(parsed)} tickets for ${SLOT_LABEL[parsed.slot]}, ${formatDrawDate(parsed.date, "short")}.`);
  };
  const fid = useId();
  return (
    <Sheet title="Add bundle" eyebrow="Stock received" onClose={onClose} testId="sl-add-sheet">
      <form className="sl-form" onSubmit={submit} noValidate aria-describedby={`${fid}-err`}>
        <div className="sl-form__grid">
          <div className="field sl-wide">
            <span className="field__label">Draw</span>
            <div className="sl-seg" role="group" aria-label="Draw">
              {SLOTS.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={f.slot === s} onClick={() => set({ slot: s })}>{SLOT_LABEL[s].replace("Dear ", "")}</button>
              ))}
            </div>
          </div>
          <Field label="Draw date"><input className="input" type="date" value={f.date} min={addDays(today, -2)} max={addDays(today, 7)} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="First series"><input className="input sl-mono" value={f.series} placeholder="78G" maxLength={4} autoCapitalize="characters" onChange={(e) => set({ series: e.target.value })} data-testid="sl-f-series" /></Field>
          <div className="field sl-wide">
            <span className="field__label">Series per number</span>
            <div className="sl-seg" role="group" aria-label="Series per number">
              {SERIES_COUNTS.map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={f.perNumber === String(n)} onClick={() => set({ perNumber: String(n) })}>{n}</button>
              ))}
            </div>
          </div>
          <Field label="First number"><input className="input sl-mono" inputMode="numeric" value={f.from} placeholder="54650" maxLength={5} onChange={(e) => set({ from: e.target.value })} data-testid="sl-f-from" /></Field>
          <Field label="Last number"><input className="input sl-mono" inputMode="numeric" value={f.to} placeholder="54699 or 699" maxLength={5} onChange={(e) => set({ to: e.target.value })} data-testid="sl-f-to" /></Field>
          <Field label="Buy ₹/ticket"><input className="input" inputMode="decimal" value={f.buyPrice} onChange={(e) => set({ buyPrice: e.target.value })} data-testid="sl-f-buy" /></Field>
          <Field label="Sell ₹/ticket"><input className="input" inputMode="decimal" value={f.sellPrice} onChange={(e) => set({ sellPrice: e.target.value })} /></Field>
          <Field label="Supplier" wide><input className="input" value={f.supplier} maxLength={40} onChange={(e) => set({ supplier: e.target.value })} data-testid="sl-f-supplier" /></Field>
          <PaidSwitch value={f.paid} onChange={(paid) => set({ paid })} />
        </div>
        <p className="card__meta" aria-live="polite">
          {preview ? `${preview.to - preview.from + 1} numbers × ${preview.perNumber} series = ${ticketsIn(preview)} tickets · cost ${formatRupees(ticketsIn(preview) * preview.buyPrice)}` : "Fill in the bundle as it is printed on the agency receipt."}
        </p>
        {err ? <p className="field__error" id={`${fid}-err`} role="alert">{err}</p> : null}
        <button type="submit" className="btn btn--primary btn--block" data-testid="sl-f-save">Add bundle</button>
      </form>
    </Sheet>
  );
}

/* ---------- Credit ---------- */

function CreditSection({ bundles, credit, today }: { bundles: Bundle[]; credit: ReturnType<typeof useShopLedger>["credit"]; today: string }) {
  const [kind, setKind] = useState<PartyKind>("customer");
  const [party, setParty] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"given" | "paid">("given");
  const [noteText, setNoteText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<PartyBalance | null>(null);
  const all = balances(credit, bundles);
  const list = all.filter((p) => p.kind === kind);
  const total = list.reduce((s, p) => s + Math.max(0, p.balance), 0);
  // A supplier with a negative balance owes the shop a refund for returned tickets.
  const owedToShop = list.reduce((s, p) => s + Math.max(0, -p.balance), 0);
  const names = [...new Set(list.map((p) => p.party))];
  const listId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!party.trim()) return setErr(kind === "customer" ? "Enter the customer's name." : "Enter the supplier's name.");
    if (a === null) return setErr("Enter an amount.");
    shopLedgerStore().addCredit({ id: newId(), kind, party: party.trim().slice(0, 40), date: today, type, amount: a, addedAt: new Date().toISOString(), ...(noteText.trim() ? { note: noteText.trim().slice(0, 80) } : {}) });
    setErr(null);
    setAmount("");
    setNoteText("");
  };

  const givenLabel = kind === "customer" ? "Gave on credit" : "Took stock on credit";
  const paidLabel = kind === "customer" ? "Got paid" : "Paid supplier";

  return (
    <section className="card hud" id="sl-sec-credit" aria-labelledby="sl-credit-title" data-testid="sl-credit">
      <p className="hud-label">Udhaar</p>
      <div className="sl-head">
        <h2 className="card__title" id="sl-credit-title">Credit</h2>
        <div className="sl-seg" role="group" aria-label="Whose credit">
          <button type="button" className="chip" aria-pressed={kind === "customer"} onClick={() => setKind("customer")}>Customers</button>
          <button type="button" className="chip" aria-pressed={kind === "supplier"} onClick={() => setKind("supplier")}>Suppliers</button>
        </div>
      </div>
      <p className="sl-hint">
        {kind === "customer"
          ? "Who took tickets on credit and how much they still owe you. Tap a name for its history."
          : "What you owe each agency for stock on credit, less refunds for returned tickets. Tap a name for its history."}
      </p>
      <p className="sl-credit-total">
        <span className="hud-label">{kind === "customer" ? "Customers owe you" : "You owe suppliers"}</span>
        <b className="sl-mono" data-testid="sl-credit-total">{formatRupees(total)}</b>
      </p>
      {kind === "supplier" && owedToShop > 0 ? (
        <p className="sl-credit-total" data-testid="sl-refund-due">
          <span className="hud-label">Refunds due to you</span>
          <b className="sl-mono sl-pos">{formatRupees(owedToShop)}</b>
        </p>
      ) : null}
      {list.length ? (
        <ul className="sl-list">
          {list.map((p) => (
            <li key={p.party}>
              <button type="button" className="sl-row" onClick={() => setOpen(p)}>
                <span className="sl-row__main">
                  <span className="sl-row__nums sl-row__name">{p.party}</span>
                  <span className="sl-row__meta">
                    {givenLabel} {formatRupees(p.given)} · paid {formatRupees(p.paid)}
                    {p.refunds ? ` · refunds ${formatRupees(p.refunds)}` : ""}
                  </span>
                </span>
                <span className={`sl-mono sl-bal${p.balance > 0 ? " is-due" : p.balance < 0 ? " sl-pos" : ""}`}>
                  {p.balance > 0 ? formatRupees(p.balance) : p.balance < 0 ? `Owes you ${formatRupees(-p.balance)}` : "Settled"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card__meta">{kind === "customer" ? "No customer owes you anything." : "You owe no supplier anything. Bundles marked “on credit” show here."}</p>
      )}

      <form className="sl-form" onSubmit={submit} noValidate>
        <h3 className="sl-sub">Add an entry</h3>
        <p className="sl-hint">{kind === "customer" ? "Record tickets given on credit, or money a customer paid back." : "Record stock taken on credit, or money you paid an agency."}</p>
        <div className="sl-seg" role="group" aria-label="Entry type">
          <button type="button" className="chip" aria-pressed={type === "given"} onClick={() => setType("given")}>{givenLabel}</button>
          <button type="button" className="chip" aria-pressed={type === "paid"} onClick={() => setType("paid")}>{paidLabel}</button>
        </div>
        <div className="sl-form__grid">
          <Field label={kind === "customer" ? "Customer" : "Supplier"} wide>
            <input className="input" value={party} maxLength={40} list={listId} onChange={(e) => setParty(e.target.value)} data-testid="sl-c-party" />
            <datalist id={listId}>{names.map((n) => <option key={n} value={n} />)}</datalist>
          </Field>
          <Field label="Amount ₹"><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="sl-c-amount" /></Field>
          <Field label="Note (optional)"><input className="input" value={noteText} maxLength={80} onChange={(e) => setNoteText(e.target.value)} /></Field>
        </div>
        {err ? <p className="field__error" role="alert">{err}</p> : null}
        <button type="submit" className="btn" data-testid="sl-c-save">Add entry</button>
      </form>

      {open ? <PartySheet p={open} entries={credit.filter((e) => e.kind === open.kind && e.party.trim().toLowerCase() === open.party.toLowerCase())} bundles={bundles.filter((b) => open.kind === "supplier" && b.paid === "credit" && b.supplier.trim().toLowerCase() === open.party.toLowerCase())} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

function PartySheet({ p, entries, bundles, onClose }: { p: PartyBalance; entries: ReturnType<typeof useShopLedger>["credit"]; bundles: Bundle[]; onClose: () => void }) {
  const rows = [
    ...entries.map((e) => ({ id: e.id, date: e.date, text: `${e.type === "given" ? (p.kind === "customer" ? "Gave on credit" : "Stock on credit") : p.kind === "customer" ? "Paid you" : "You paid"}${e.note ? ` · ${e.note}` : ""}`, amount: e.type === "given" ? e.amount : -e.amount, removable: true })),
    ...bundles.map((b) => ({ id: b.id, date: b.date, text: `Bundle ${b.series} ${rangeLabel(b)} (${batchCount(b) * b.perNumber} tickets)`, amount: ticketsIn(b) * b.buyPrice, removable: false }))
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Sheet title={p.party} eyebrow={p.kind === "customer" ? "Customer credit" : "Supplier credit"} onClose={onClose} testId="sl-party">
      <p className="sl-credit-total">
        <span className="hud-label">{p.kind === "customer" ? "Owes you" : "You owe"}</span>
        <b className="sl-mono">{formatRupees(p.balance)}</b>
      </p>
      <ul className="sl-hist">
        {rows.map((r) => (
          <li key={r.id}>
            <span className="card__meta">{formatDrawDate(r.date, "short")}</span>
            <span>{r.text}</span>
            <span className="sl-mono">{r.amount > 0 ? "+" : "−"}{formatRupees(Math.abs(r.amount))}</span>
            {r.removable ? <button type="button" className="btn btn--ghost sl-x" aria-label={`Delete entry of ${formatDrawDate(r.date, "short")}`} onClick={() => shopLedgerStore().removeCredit(r.id)}>×</button> : <span />}
          </li>
        ))}
      </ul>
      <p className="card__meta">Bundles bought on credit are added automatically. Change them in the bundle.</p>
    </Sheet>
  );
}
