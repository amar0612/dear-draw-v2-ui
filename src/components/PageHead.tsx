import type { ReactNode } from "react";

export function PageHead({ eyebrow, title, lede, aside }: { eyebrow?: string; title: ReactNode; lede?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="page-head">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <div className="page-head__row">
        <h1 className="page-title">{title}</h1>
        {aside}
      </div>
      {lede ? <p className="lede">{lede}</p> : null}
    </header>
  );
}
