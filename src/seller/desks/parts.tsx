import type { ReactNode } from "react";
import { IconChevronLeft, IconChevronRight } from "../../components/icons";
import { formatRupees, round2 } from "../../ledger/domain";
import { addDays } from "../../premium/draws";
import type { Edit, ShopTotals } from "../domain";
import { plusMinus } from "../book";
import { whenText } from "../tables";
import { SPANS, toneOf, type View } from "./view";

export function PeriodBar({ v, today }: { v: View; today: string }) {
  const { span, date, first, last } = v;
  const most = addDays(today, 7);
  const later = span === "day" ? addDays(date, 1) : addDays(last, 1);
  const go = (d: string) => v.set({ d });
  return (
    <div className="bank-period">
      <div className="bank-tabs" role="group" aria-label="Period">
        {SPANS.map(([x, label]) => <button key={x} type="button" aria-pressed={span === x} onClick={() => v.set({ p: x })}>{label}</button>)}
      </div>
      {span === "all" ? <p className="bank-date bank-date--all">{v.when}</p> : (
        <div className="bank-date">
          <button type="button" aria-label={`Previous ${span}`} onClick={() => go(span === "day" ? addDays(date, -1) : addDays(first, -1))}><IconChevronLeft /></button>
          <label>
            <span className="visually-hidden">Date</span>
            <b>{v.when}</b>
            <input type="date" value={date} max={most} onChange={(e) => e.target.value && go(e.target.value)} />
          </label>
          <button type="button" aria-label={`Next ${span}`} disabled={later > most} onClick={() => go(later)}><IconChevronRight /></button>
        </div>
      )}
    </div>
  );
}

export function Tabs({ items, value, label, onPick }: { items: [id: string, label: string][]; value: string; label: string; onPick: (id: string) => void }) {
  return (
    <div className="bank-tabs" role="group" aria-label={label}>
      {items.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{text}</button>)}
    </div>
  );
}
export function Chips({ items, value, label, onPick }: { items: [id: string, label: string][]; value: string; label: string; onPick: (id: string) => void }) {
  return (
    <div className="bank-chips" role="group" aria-label={label}>
      {items.map(([id, text]) => <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onPick(id)}>{text}</button>)}
    </div>
  );
}

export function DeskHead({ title, children }: { title: string; children: ReactNode }) {
  return <header className="bank-head"><h1>{title}</h1><p>{children}</p></header>;
}

/** Two or three figures side by side. */
export function Figures({ items }: { items: { label: string; value: string; tone?: string; id?: string }[] }) {
  return (
    <dl className="bank-figs">
      {items.map((f) => <div key={f.label}><dt>{f.label}</dt><dd className={f.tone} data-testid={f.id}>{f.value}</dd></div>)}
    </dl>
  );
}

/** One person or agency, opening their own page. */
export function PartyRow({ name, unknown, sub, amount, due, dueText, onOpen }: { name: string; unknown?: boolean; sub: string; amount: number; due: number; dueText: string; onOpen: () => void }) {
  return (
    <button type="button" className="bank-party" onClick={onOpen} data-testid="party">
      <i className="bank-ring" aria-hidden="true">{unknown ? "?" : name.trim().charAt(0).toUpperCase()}</i>
      <span><b>{name}</b><small>{sub}</small></span>
      <span className="bank-row__end"><strong>{formatRupees(amount)}</strong>{due > 0 ? <small data-due>{formatRupees(due)} {dueText}</small> : null}</span>
      <IconChevronRight aria-hidden="true" />
    </button>
  );
}

/** One line in the book. It opens the details, where it can be corrected. */
export function LineRow({ title, nums, sub, amount, tag, due, onOpen, testId = "line" }: { title: string; nums: string; sub: string; amount: string; tag?: string; due?: boolean; onOpen: () => void; testId?: string }) {
  return (
    <button type="button" className="bank-row" onClick={onOpen} data-testid={testId}>
      <span><b>{title} <span>{nums}</span></b><small>{sub}</small></span>
      <span className="bank-row__end"><strong>{amount}</strong>{tag ? <small data-due={due || undefined}>{tag}</small> : null}</span>
    </button>
  );
}

export function Statement({ t }: { t: ShopTotals }) {
  const seller = round2(t.sellerSold + t.sellerKept);
  return (
    <dl className="bank-lines">
      <div><dt>Ticket sales</dt><dd>{formatRupees(t.sales)}</dd></div>
      {t.refund ? <div><dt>Refunds for returns</dt><dd>+{formatRupees(t.refund)}</dd></div> : null}
      {t.unsoldPrizes ? <div><dt>Prizes on tickets you kept</dt><dd>+{formatRupees(t.unsoldPrizes)}</dd></div> : null}
      {seller ? <div><dt>Seller prizes</dt><dd>+{formatRupees(seller)}</dd></div> : null}
      <div><dt>Paid for tickets</dt><dd>{t.cost ? "−" : ""}{formatRupees(t.cost)}</dd></div>
      <div className="bank-lines__total"><dt>{t.profit < 0 ? "Loss" : "Profit"}</dt><dd className={toneOf(t.profit)}>{plusMinus(t.profit)}</dd></div>
    </dl>
  );
}

/** What was changed, before and after. There is no way to take a line out of it. */
export function Trail({ edits, label }: { edits: Edit[]; label?: boolean }) {
  return (
    <ol className="bank-trail">
      {edits.map((e, i) => (
        <li key={e.id} data-testid="edit">
          <small>{whenText(e.at)}{e.admin ? " · approved by the admin" : ""}</small>
          {label && edits[i - 1]?.label !== e.label ? <b>{e.label}</b> : null}
          <p>{e.field}: <s>{e.from}</s> <span aria-hidden="true">→</span><span className="visually-hidden">changed to</span> <strong>{e.to}</strong></p>
        </li>
      ))}
    </ol>
  );
}
export const None = ({ children }: { children: ReactNode }) => <p className="bank__none">{children}</p>;
