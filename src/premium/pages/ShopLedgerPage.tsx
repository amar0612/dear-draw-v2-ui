import { useEffect, useId, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useApiRuntime } from "../../api/context";
import { IconCamera, IconChevronLeft, IconChevronRight, IconLedger, IconPencil, IconStore } from "../../components/icons";
import { splitDuration } from "../../domain/schedule";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { DEFAULT_PRICE, formatRupees, periodRange, round2, type Period } from "../../ledger/domain";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { Sheet } from "../components/Sheet";
import { goTo as jumpTo, usePageAction } from "../pageAction";
import { addDays, drawInstant, istDate, nextSlot, nextDrawDate, SLOTS } from "../draws";
import { SERIES_COUNTS, SLOT_LABEL, sampleReceipt, type DrawSlot } from "../receipt";
import { ReceiptUploadSheet } from "../../seller/ReceiptUploadSheet";
import { premiumStore, usePremium } from "../store";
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
  partyHistory,
  shopTotals,
  ticketsIn,
  unsoldLoss,
  type Bundle,
  type BundleInput,
  type BundleOutcome,
  type PartyBalance,
  type PartyKind
} from "../../seller/domain";
import { BuyersSection } from "../../seller/BuyersSection";
import { downloadText } from "../../seller/download";
import { LedgerFeed } from "../../seller/LedgerFeed";
import { ledgerFeed, stillToCome } from "../../seller/feed";
import { DEMO_DAYS, demoMonth, SHOP_SAMPLE_PREFIX } from "../../seller/sample";
import { salePrices } from "../../seller/sales";
import { ledgerTwin, useSettleDraws } from "../../seller/settle";
import { shopLedgerStore, useShopLedger } from "../../seller/store";
import { useShopResults } from "../../seller/useShopResults";
import "../desk/desk.css";
import "../desk/paper.css";
import "../../seller/shop-ledger.css";
import "../../seller/khata.css";

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const drawAt = (b: Pick<Bundle, "date" | "slot">) => drawInstant(b.date, b.slot);
const signed = (n: number) => (n > 0 ? `+${formatRupees(n)}` : formatRupees(n));
const tone = (n: number) => (n > 0 ? "sl-pos" : n < 0 ? "sl-neg" : "");
const rangeLabel = (b: Pick<Bundle, "from" | "to">) => (b.to > b.from ? `${pad5(b.from)}–${pad5(b.to)}` : pad5(b.from));

const SLOT_TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };
const PERIOD_NAME: Record<Period, string> = { day: "Day", week: "Week", month: "Month" };

function goTo(id: string) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView?.({ behavior: still ? "auto" : "smooth", block: "start" });
}

/** "5 h 20 min", for the time left before a draw. */
function dueIn(ms: number): string {
  const { h, m } = splitDuration(ms);
  const hours = Number(h);
  return hours >= 48 ? `${Math.floor(hours / 24)} days` : hours ? `${hours} h ${Number(m)} min` : `${Number(m)} min`;
}

/** The same place in the period before or after. */
function step(period: Period, date: string, by: -1 | 1): string {
  if (period === "day") return addDays(date, by);
  const [first, last] = periodRange(period, date);
  return by < 0 ? addDays(first, -1) : addDays(last, 1);
}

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

  usePageAction((a) => {
    if (a === "receipt") setUploading(true);
    if (a === "stock") jumpTo("sl-sec-bundles");
    if (a === "credit") jumpTo("sl-sec-credit");
  });

  // Tickets left on the desk at draw time arrive here as unsold.
  useSettleDraws(now);

  // Old bundles go quietly; the page says they are kept 45 days.
  useEffect(() => void shopLedgerStore().purge(today), [today]);

  const rows = useMemo(() => {
    const prices = salePrices(seller.batches, bundles);
    return bundles.map((b) => bundleOutcome(b, results.get(drawIdOfBundle(b)), prices.get(b.id)));
  }, [bundles, results, seller.batches]);
  const feed = useMemo(() => ledgerFeed(rows, bundles, seller.batches, credit, now), [rows, bundles, seller.batches, credit, now]);
  const [first, last] = periodRange(period, date);
  const inPeriod = rows.filter((r) => r.bundle.date >= first && r.bundle.date <= last);
  // Stock for a draw still to come is neither profit nor loss yet.
  const drawn = inPeriod.filter((r) => drawAt(r.bundle) <= now);
  const t = shopTotals(drawn);
  const coming = stillToCome(inPeriod.filter((r) => drawAt(r.bundle) > now));
  const upcoming = rows.filter((r) => drawAt(r.bundle) > now).sort((a, b) => drawAt(a.bundle) - drawAt(b.bundle));
  const nextAt = upcoming[0] ? drawAt(upcoming[0].bundle) : null;
  const dueNext = upcoming.filter((r) => drawAt(r.bundle) === nextAt);
  const toConfirm = rows.filter((r) => r.firstToConfirm);
  const imported = new Set(bundles.map((b) => b.deskId).filter(Boolean));
  const deskNew = seller.batches.filter((b) => !b.settled && !imported.has(b.id) && !ledgerTwin(b, bundles));
  const noPrice = bundles.filter((b) => b.deskId && !b.buyPrice).length;
  const lastDay = addDays(today, 7);
  const later = step(period, date, 1);
  const hasSample = bundles.some((b) => b.id.startsWith(SHOP_SAMPLE_PREFIX));
  const openRow = rows.find((r) => r.bundle.id === open) ?? null;

  const groups = new Map<string, BundleOutcome[]>();
  for (const r of [...inPeriod].sort((a, b) => drawAt(b.bundle) - drawAt(a.bundle) || a.bundle.from - b.bundle.from)) {
    const k = `${r.bundle.date}|${r.bundle.slot}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  async function loadSample() {
    setNote("Loading the demo month…");
    try {
      const { data } = await api.listResults({ from: addDays(today, -DEMO_DAYS), to: today, limit: 100 });
      const demo = demoMonth(data, now);
      shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, demo);
      setSampleStock(demo.batches);
      setPeriod("week");
      setDate(today);
      setNote(`Added a demo month: ${demo.bundles.length} bundles, with sales, returns, winners and credit. Every name says it is a sample.`);
    } catch {
      setNote("Could not load the demo results.");
    }
  }

  function setSampleStock(batches: typeof seller.batches) {
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [...s.seller.batches.filter((b) => !b.id.startsWith(SHOP_SAMPLE_PREFIX)), ...batches] } }));
  }
  function clearSample() {
    shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, { bundles: [], credit: [] });
    setSampleStock([]);
    setNote("The demo month is gone. Anything you added yourself is still here.");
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
    <div className="premium-page desk sl">
      <DashboardTabs side="seller" />

      {feed.length ? <LedgerFeed key={feed[0]?.id} items={feed} now={now} onOpen={setOpen} /> : null}

      <section className="khata" id="sl-sec-summary" aria-labelledby="sl-title" data-testid="sl-summary">
        <header>
          <svg viewBox="0 0 120 56" aria-hidden="true">
            {[[24, 4], [60, 6], [96, 3]].map(([x = 0, n = 0], k) => Array.from({ length: n }, (_, i) => (
              <g key={`${k}-${i}`} className="khata__coin" style={{ "--i": k + i } as CSSProperties}>
                <path d={`M${x - 15} ${47 - i * 6} v4 a15 5 0 0 0 30 0 v-4z`} fill="#a86f16" />
                <ellipse cx={x} cy={47 - i * 6} rx="15" ry="5" fill="#ffd873" />
                {i === n - 1 ? <ellipse cx={x} cy={47 - i * 6} rx="10" ry="3" fill="none" stroke="#a86f16" /> : null}
              </g>
            )))}
          </svg>
          <h1 id="sl-title">Shop ledger</h1>
          <p>Your stock, sales and credit in one book</p>
        </header>
        <div className="khata__page">
          <div className="khata__periods" role="group" aria-label="Period">
            {(["day", "week", "month"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}>{PERIOD_NAME[p]}</button>
            ))}
          </div>
          <div className="khata__date">
            <button type="button" aria-label={`Previous ${period}`} onClick={() => setDate(step(period, date, -1))}><IconChevronLeft /></button>
            <label>
              <span className="visually-hidden">Date</span>
              <b>{first === last ? formatDrawDate(first) : `${formatDrawDate(first, "short")} – ${formatDrawDate(last, "short")}`}</b>
              <input type="date" value={date} max={lastDay} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </label>
            <button type="button" aria-label={`Next ${period}`} disabled={later > lastDay} onClick={() => setDate(later)}><IconChevronRight /></button>
          </div>
          <div className={`khata__profit${t.profit < 0 ? " is-loss" : ""}`}>
            <p>{t.profit < 0 ? "Loss" : "Profit"}</p>
            <b key={t.profit} data-testid="sl-profit">{signed(t.profit)}</b>
          </div>
          <dl className="khata__lines">
            <div><dt>Ticket sales</dt><dd>{formatRupees(t.sales)}</dd></div>
            {t.refund ? <div><dt>Refunds for returns</dt><dd>+{formatRupees(t.refund)}</dd></div> : null}
            {t.unsoldPrizes ? <div><dt>Prizes on tickets you kept</dt><dd>+{formatRupees(t.unsoldPrizes)}</dd></div> : null}
            <div><dt>Paid for tickets</dt><dd>{t.cost ? "−" : ""}{formatRupees(t.cost)}</dd></div>
          </dl>
          {t.tickets ? (
            <div className="khata__split">
              <p>Of {t.tickets.toLocaleString("en-IN")} tickets received</p>
              <div aria-hidden="true">
                {[t.sold, t.returned, t.unsold].map((n, i) => n ? <i key={i} data-part={i} style={{ flexGrow: n }} /> : null)}
              </div>
              <ul>
                <li data-part="0"><b>{t.sold.toLocaleString("en-IN")}</b> sold</li>
                <li data-part="1"><b>{t.returned.toLocaleString("en-IN")}</b> returned</li>
                <li data-part="2"><b>{t.unsold.toLocaleString("en-IN")}</b> kept unsold</li>
              </ul>
            </div>
          ) : <p className="khata__none">Nothing written for this {period} yet.</p>}
          {coming.tickets ? <p className="khata__note" data-testid="sl-coming">{coming.tickets.toLocaleString("en-IN")} tickets worth {formatRupees(coming.cost)} are for a draw still to come. They join your profit after the draw.</p> : null}
          {t.unsoldWinners > 0 ? (
            <p className="khata__note" data-testid="sl-unsold-wins">
              {t.unsoldWinners} ticket{t.unsoldWinners === 1 ? "" : "s"} you kept won {formatRupees(t.unsoldPrizes)}. After the ticket price, that is {signed(t.unsoldWinNet)} for you.
            </p>
          ) : null}
          {t.unsoldLosers > 0 ? (
            <p className="khata__note" data-testid="sl-unsold-loss">
              {t.unsoldLosers.toLocaleString("en-IN")} ticket{t.unsoldLosers === 1 ? "" : "s"} you kept did not win and cost you {formatRupees(unsoldLoss(drawn))}. Return tickets before the draw to get that money back.
            </p>
          ) : null}
          {t.soldPrizes > 0 ? (
            <p className="khata__note" data-testid="sl-sold-prizes">
              Your buyers won {formatRupees(t.soldPrizes)} on {t.winningSold} ticket{t.winningSold === 1 ? "" : "s"} you sold.
            </p>
          ) : null}
          {loading ? <p className="khata__note">Checking results…</p> : error ? <p className="khata__note">Results could not be loaded. Winners will show when they can.</p> : null}
        </div>
      </section>

      <section className="sl-do" id="sl-sec-add" aria-label="Add to your ledger">
        <div className="quick">
          <button type="button" onClick={() => setUploading(true)} data-testid="sl-upload"><IconCamera aria-hidden="true" />Upload receipt</button>
          <button type="button" onClick={() => setAdding(true)} data-testid="sl-add"><IconPencil aria-hidden="true" />Add by hand</button>
          <button type="button" onClick={() => goTo("sl-sec-bundles")}><IconStore aria-hidden="true" />Your stock</button>
          <button type="button" onClick={() => goTo("sl-sec-credit")}><IconLedger aria-hidden="true" />Credit book</button>
        </div>
        <div className="sl-more">
          {deskNew.length ? <button type="button" onClick={importDesk} data-testid="sl-import">Bring in {deskNew.length} from Seller desk</button> : null}
          {inPeriod.length ? <button type="button" onClick={exportCsv}>Save as a spreadsheet</button> : null}
          {mode === "mock" && (hasSample || bundles.length || credit.length) ? <button type="button" onClick={() => void loadSample()} data-testid="sl-sample">{hasSample ? "Reload demo month" : "Try a demo month"}</button> : null}
          {hasSample ? <button type="button" onClick={clearSample} data-testid="sl-sample-clear">Remove demo month</button> : null}
        </div>
        {noPrice ? <p className="sl-price" data-testid="sl-price">{noPrice} {noPrice === 1 ? "bundle" : "bundles"} from your desk {noPrice === 1 ? "has" : "have"} no buying price yet, so your profit looks too high. Open {noPrice === 1 ? "it" : "each one"} below and add the price.</p> : null}
        {note ? <p className="sl-note" role="status">{note}</p> : null}
      </section>

      {!bundles.length && !credit.length ? (
        <section className="setup" aria-labelledby="sl-start">
          <h2 id="sl-start">Three things to do each day</h2>
          <ol>
            {[
              ["Write in what you received", "Photograph the agency receipt, or add a bundle by hand."],
              ["Mark what came back", "Before the draw, mark the tickets you returned or could not sell."],
              ["Read your profit", "After the draw, your winners and profit are worked out for you."]
            ].map(([a, b], i) => (
              <li key={a}><span className="setup__no">{i + 1}</span><div><h3>{a}</h3><p>{b}</p></div></li>
            ))}
          </ol>
          {mode === "mock" ? <button type="button" className="btn setup__sample" onClick={() => void loadSample()} data-testid="sl-sample">Show me a filled-in ledger</button> : null}
        </section>
      ) : null}

      {dueNext.length ? (
        <section className="sl-due" id="sl-sec-due" aria-labelledby="sl-due-title" data-testid="sl-due">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <g className="sl-due__bell"><path d="M14 22 A12 12 0 0 1 32 12 M66 22 A12 12 0 0 0 48 12" fill="none" stroke="#ffe3a1" strokeWidth="8" strokeLinecap="round" /><path d="M22 68 l-6 7 M58 68 l6 7" stroke="#ffe3a1" strokeWidth="6" strokeLinecap="round" /><circle cx="40" cy="44" r="29" fill="#fff6df" stroke="#d9ab4e" strokeWidth="6" /><path d="M40 28 V45 L51 51" fill="none" stroke="#6d1826" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>
          </svg>
          <p className="sl-due__when">{dueNext[0] ? `${SLOT_LABEL[dueNext[0].bundle.slot]} · ${formatDrawDate(dueNext[0].bundle.date, "short")}` : ""}{nextAt ? <b>{dueIn(nextAt - now)} left</b> : null}</p>
          <h2 id="sl-due-title">Return what you can't sell</h2>
          <p>Returned tickets are refunded. Tickets you keep are your cost, but any prize on them is yours.</p>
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
        <section className="sl-first" role="status" data-testid="sl-confirm">
          <h2>1st prize number in your stock</h2>
          <p>Do you hold the winning series? Tap to check.</p>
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

      <section className="racks" id="sl-sec-bundles" aria-labelledby="sl-bundles-title">
        <h2 id="sl-bundles-title">Your stock</h2>
        {groups.size ? <p className="sec-hint">Tap a bundle to mark returns and unsold tickets, see winners or change prices.</p> : null}
        {groups.size === 0 ? (
          <div className="racks__empty" data-testid="sl-empty">
            <div className="racks__line" aria-hidden="true"><i /><i /><i /><i /></div>
            <p>No bundles for this {period}.</p>
            <button type="button" className="btn btn--primary" onClick={() => setUploading(true)}>Upload a receipt</button>
          </div>
        ) : (
          [...groups.entries()].map(([k, rs]) => {
            const [d = "", s = "1pm"] = k.split("|");
            const gt = shopTotals(rs);
            return (
              <div key={k} className="rack" data-tone={SLOT_TONE[s as DrawSlot]}>
                <h3>
                  {SLOT_LABEL[s as DrawSlot]} · {formatDrawDate(d, "short")}
                  <b className={rs.every((r) => r.status === "waiting") ? "is-waiting" : tone(gt.profit)}>{rs.every((r) => r.status === "waiting") ? "Waiting for the result" : signed(gt.profit)}</b>
                </h3>
                <ul>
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

      <BuyersSection batches={seller.batches} bundles={bundles} first={first} last={last} period={period} />
      <CreditSection bundles={bundles} credit={credit} today={today} />

      <p className="sl-keep">Kept on this phone only. Bundles are deleted 45 days after their draw.</p>
      <DemoNotice />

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
  const wonCount = r.wins.reduce((s, w) => s + w.sold + w.unsold, 0);
  return (
    <button type="button" className="slip" data-tone={SLOT_TONE[b.slot]} onClick={onOpen} data-testid="sl-bundle" aria-label={`${b.series} · ${rangeLabel(b)}, ${r.tickets} tickets, ${r.sold} sold, ${r.returned} returned, ${r.unsold} unsold${r.status === "waiting" ? "" : won ? `, ${wonCount} won` : ", no win"}`}>
      <span className="slip__series"><b>{b.series}</b><small>{b.perNumber} series</small></span>
      <span className="slip__main">
        <b>{rangeLabel(b)}</b>
        <span className="slip__bar" aria-hidden="true">{[r.sold, r.returned, r.unsold].map((n, i) => n ? <i key={i} data-part={i} style={{ flexGrow: n }} /> : null)}</span>
        <small>{r.sold} sold{r.returned ? ` · ${r.returned} returned` : ""}{r.unsold ? ` · ${r.unsold} unsold` : ""}</small>
        <small>{b.supplier}{b.paid === "credit" ? " · on credit" : ""}</small>
      </span>
      {r.status === "waiting" ? <IconChevronRight aria-hidden="true" /> : <span className={`slip__stamp${won ? " is-won" : ""}`}>{won ? <><b>{wonCount}</b> won</> : "No win"}</span>}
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
          <Stat label="Unsold" value={`${r.unsold}`} tone={r.unsold ? "sl-neg" : ""} />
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
          <Field label="Series, like 78G"><input className="input sl-mono" value={f.series} placeholder="78G" maxLength={4} autoCapitalize="characters" onChange={(e) => set({ series: e.target.value })} data-testid="sl-f-series" /></Field>
          <div className="field sl-wide">
            <span className="field__label">Tickets of each number</span>
            <div className="sl-seg" role="group" aria-label="Tickets of each number">
              {SERIES_COUNTS.map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={f.perNumber === String(n)} onClick={() => set({ perNumber: String(n) })}>{n}</button>
              ))}
            </div>
          </div>
          <Field label="First number"><input className="input sl-mono" inputMode="numeric" value={f.from} placeholder="54650" maxLength={5} onChange={(e) => set({ from: e.target.value })} data-testid="sl-f-from" /></Field>
          <Field label="Last number (if a row)"><input className="input sl-mono" inputMode="numeric" value={f.to} placeholder="54699 or 699" maxLength={5} onChange={(e) => set({ to: e.target.value })} data-testid="sl-f-to" /></Field>
          <Field label="Buy ₹/ticket"><input className="input" inputMode="decimal" value={f.buyPrice} onChange={(e) => set({ buyPrice: e.target.value })} data-testid="sl-f-buy" /></Field>
          <Field label="Sell ₹/ticket"><input className="input" inputMode="decimal" value={f.sellPrice} onChange={(e) => set({ sellPrice: e.target.value })} /></Field>
          <Field label="Supplier" wide><input className="input" value={f.supplier} maxLength={40} onChange={(e) => set({ supplier: e.target.value })} data-testid="sl-f-supplier" /></Field>
          <PaidSwitch value={f.paid} onChange={(paid) => set({ paid })} />
        </div>
        <p className="card__meta" aria-live="polite">
          {preview ? `${preview.to - preview.from + 1} numbers × ${preview.perNumber} of each = ${ticketsIn(preview)} tickets · cost ${formatRupees(ticketsIn(preview) * preview.buyPrice)}` : "Fill in the bundle as it is printed on the agency receipt."}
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
    <section className="udhaar paper" id="sl-sec-credit" aria-labelledby="sl-credit-title" data-testid="sl-credit">
      <div>
        <h2 id="sl-credit-title">Credit book <small lang="hi">उधार</small></h2>
        <div className="intake__tabs" role="group" aria-label="Whose credit">
          <button type="button" aria-pressed={kind === "customer"} onClick={() => setKind("customer")}>Customers</button>
          <button type="button" aria-pressed={kind === "supplier"} onClick={() => setKind("supplier")}>Suppliers</button>
        </div>
      </div>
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
                <span className="udhaar__face" aria-hidden="true">{p.party.trim().charAt(0).toUpperCase()}</span>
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
        <p className="udhaar__none">{kind === "customer" ? "No customer owes you anything." : "You owe no supplier anything. Bundles marked “on credit” show here."}</p>
      )}

      <form className="sl-form" onSubmit={submit} noValidate>
        <h3 className="sl-sub">Write a new entry</h3>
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
        <button type="submit" className="btn btn--primary btn--block" data-testid="sl-c-save">Write it in</button>
      </form>

      {open ? <PartySheet p={open} entries={credit} bundles={bundles} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

function PartySheet({ p, entries, bundles, onClose }: { p: PartyBalance; entries: ReturnType<typeof useShopLedger>["credit"]; bundles: Bundle[]; onClose: () => void }) {
  const rows = partyHistory(p, entries, bundles);
  return (
    <Sheet title={p.party} eyebrow={p.kind === "customer" ? "Customer credit" : "Supplier credit"} onClose={onClose} testId="sl-party">
      <p className="sl-credit-total">
        <span className="hud-label">{p.kind === "customer" || p.balance < 0 ? "Owes you" : "You owe"}</span>
        <b className="sl-mono">{formatRupees(Math.abs(p.balance))}</b>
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
      <p className="card__meta">Stock on credit and refunds are added automatically. Change them in the bundle.</p>
    </Sheet>
  );
}
