import { useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ApiError } from "../api/errors";
import { useDefinitions, useResultsHistory, type HistoryFilters } from "../api/queries";
import type { Result } from "../api/types";
import { PageHead } from "../components/PageHead";
import { ResultRow } from "../components/ResultRow";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { makeDrawId } from "../domain/drawId";
import { filtersFromSearch, filtersToSearch, validateFilters } from "../domain/historyFilters";
import { addDays, formatDrawDate, todayIn } from "../domain/time";

const TZ = "Asia/Kolkata";
const PAGE_SIZE = 20;

function groupByDate(results: Result[]): [string, Result[]][] {
  const groups = new Map<string, Result[]>();
  for (const r of results) groups.set(r.draw_date, [...(groups.get(r.draw_date) ?? []), r]);
  return [...groups.entries()];
}

export function HistoryPage() {
  const [sp, setSp] = useSearchParams();
  const applied = useMemo(() => filtersFromSearch(sp), [sp]);
  const appliedErrors = validateFilters(applied);
  const appliedValid = !appliedErrors.from && !appliedErrors.to;

  const [draft, setDraft] = useState<HistoryFilters>(applied);
  const [errors, setErrors] = useState(appliedErrors);
  const [appliedKey, setAppliedKey] = useState(sp.toString());
  if (appliedKey !== sp.toString()) {
    // URL changed (back/forward or quick range): sync the form with it.
    setAppliedKey(sp.toString());
    setDraft(applied);
    setErrors(appliedErrors);
  }

  const defs = useDefinitions();
  const q = useResultsHistory(applied, PAGE_SIZE, appliedValid);
  const today = todayIn(TZ);

  function apply(next: HistoryFilters) {
    const e = validateFilters(next);
    setErrors(e);
    if (e.from || e.to) return;
    setSp(filtersToSearch(next));
  }
  function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    apply(draft);
  }

  const ranges = [
    { label: "Last 7 days", from: addDays(today, -6), to: today },
    { label: "Last 30 days", from: addDays(today, -29), to: today },
    { label: "All dates", from: undefined, to: undefined }
  ];
  const activeRange = ranges.find((r) => r.from === applied.from && r.to === applied.to);

  const results = q.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <PageHead
        eyebrow="Explorer"
        title="Result history"
        lede="Every published result, newest first. Filter by draw and date range."
      />

      <form className="card card--flat filters" onSubmit={onSubmit} aria-label="Filter results" noValidate>
        <div className="chips" role="group" aria-label="Quick date ranges">
          {ranges.map((r) => (
            <button
              key={r.label}
              type="button"
              className="chip"
              aria-pressed={activeRange === r}
              onClick={() => apply({ ...draft, from: r.from, to: r.to })}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="filters__fields">
          <label className="field field--full">
            <span className="field__label">Draw</span>
            <select
              className="select"
              value={draft.definition ?? ""}
              onChange={(e) => setDraft({ ...draft, definition: e.target.value || undefined })}
            >
              <option value="">All draws</option>
              {defs.data?.data.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">From</span>
            <input
              className="input"
              type="date"
              max={today}
              value={draft.from ?? ""}
              aria-invalid={!!errors.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value || undefined })}
            />
            {errors.from ? <span className="field__error">{errors.from}</span> : null}
          </label>
          <label className="field">
            <span className="field__label">To</span>
            <input
              className="input"
              type="date"
              max={today}
              value={draft.to ?? ""}
              aria-invalid={!!errors.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value || undefined })}
            />
            {errors.to ? <span className="field__error" role="alert">{errors.to}</span> : null}
          </label>
          <button type="submit" className="btn btn--primary field--full">
            Apply filters
          </button>
        </div>
      </form>

      <JumpToDraw key={applied.definition ?? ""} initialDefinition={applied.definition} definitions={defs.data?.data.map((d) => ({ id: d.id, name: d.name })) ?? []} today={today} />

      <section className="section" aria-labelledby="history-results" aria-busy={q.isFetching}>
        <div className="toolbar">
          <h2 className="section__title" id="history-results">
            Published results
          </h2>
          {q.data ? (
            <span aria-live="polite">
              Showing {results.length}
              {q.hasNextPage ? "+" : ""} {results.length === 1 ? "result" : "results"}
            </span>
          ) : null}
        </div>

        {!appliedValid ? (
          <ErrorBlock error={new ApiError("invalid_parameter", null, null, "invalid filters in URL")} />
        ) : q.isPending ? (
          <LoadingBlock label="Loading results" lines={5} />
        ) : q.isError && !q.isFetchNextPageError ? (
          <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
        ) : results.length === 0 ? (
          <EmptyBlock title="No published results match">
            Try a wider date range or another draw. Draws that are pending, under review, withheld, missing or cancelled are not listed; open one by date above to see its state.
          </EmptyBlock>
        ) : (
          <>
            {groupByDate(results).map(([date, rows]) => (
              <div key={date} className="date-group">
                <h3 className="date-group__label">{formatDrawDate(date)}</h3>
                <ul className="result-list">
                  {rows.map((r) => (
                    <li key={r.draw_id}>
                      <ResultRow result={r} showDate={false} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {q.isFetchNextPageError ? <ErrorBlock error={q.error} onRetry={() => void q.fetchNextPage()} /> : null}
            {q.hasNextPage && !q.isFetchNextPageError ? (
              <button type="button" className="btn btn--block" onClick={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage}>
                {q.isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            ) : !q.hasNextPage ? (
              <p className="card__meta" style={{ textAlign: "center" }}>
                End of results.
              </p>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}

function JumpToDraw({ definitions, today, initialDefinition }: { definitions: { id: string; name: string }[]; today: string; initialDefinition?: string }) {
  const navigate = useNavigate();
  const [def, setDef] = useState(initialDefinition ?? "");
  const [date, setDate] = useState(today);
  const chosen = def || definitions[0]?.id || "";
  return (
    <form
      className="card card--flat filters"
      aria-label="Open a draw by date"
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen && date) navigate(`/draws/${encodeURIComponent(makeDrawId(chosen, date))}`);
      }}
    >
      <p className="card__meta">
        Only published results are listed below. To see the state of one draw, including draws under review or cancelled, open it by date.
      </p>
      <div className="filters__fields">
        <label className="field field--full">
          <span className="field__label">Draw</span>
          <select className="select" value={chosen} onChange={(e) => setDef(e.target.value)}>
            {definitions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Date</span>
          <input className="input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <span aria-hidden="true" />
        <button type="submit" className="btn field--full" disabled={!chosen || !date}>
          Open draw
        </button>
      </div>
    </form>
  );
}
