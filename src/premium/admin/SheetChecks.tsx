import { useQuery } from "@tanstack/react-query";
import { RELEASE_1_DRAWS } from "../../app/release";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";

/** The backend's daily check against the official sheets (tools/gazette-verify). Outcomes and times only. */
interface Checked { draw_id: string; outcome: string; tries: number; online_at: string | null; missing_at: string | null; checked_at: string }
interface Checks { schema: 1; checked_at: string; next_check_at: string; draws: Checked[] }

const URL_ = import.meta.env.VITE_CHECKS_URL?.trim() ?? "";
const WHY: Record<string, string> = {
  not_published_yet: "Official sheet not found",
  too_new: "Sheet just came online",
  MISMATCH: "Numbers differ from the official sheet. Check it by hand now",
  verify_failed: "Matches, but could not be saved",
  download_failed: "The official site did not answer",
  needs_review: "Some numbers on the sheet are hard to read. Check them by hand",
  header_not_confirmed: "The sheet's date or draw could not be confirmed. Check it by hand",
  unexpected_structure: "The sheet looks different from usual. Check it by hand",
  unreadable: "The sheet could not be read. Check it by hand"
};
/** These fix themselves on a later run, so they are only reported once a second try has failed too. */
const PATIENT = new Set(["not_published_yet", "too_new", "download_failed"]);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit" });
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
const name = (id: string) => `Dear ${RELEASE_1_DRAWS.find((d) => d.id === id.slice(0, -11))?.short ?? id.slice(0, -11)}, ${formatDrawDate(id.slice(-10), "short")}`;

async function load(url: string): Promise<Checks> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const c = (await r.json()) as Checks;
  if (c.schema !== 1 || !Array.isArray(c.draws)) throw new Error("unexpected contents");
  return c;
}

export function SheetChecks({ url = URL_ }: { url?: string }) {
  const q = useQuery({ queryKey: ["sheet-checks", url], queryFn: () => load(url), enabled: url !== "", staleTime: 300_000 });
  const now = useNow(60_000).getTime();
  if (!url) return null;
  const c = q.data;
  const open = c?.draws.filter((d) => d.outcome !== "verified" && d.outcome !== "match") ?? [];
  const report = open.filter((d) => !PATIENT.has(d.outcome) || d.tries >= 2);
  const waiting = open.filter((d) => !report.includes(d));
  const online = c?.draws.find((d) => d.online_at)?.online_at;
  // Two runs a day: well past the promised time means they have stopped.
  const late = c && now - Date.parse(c.next_check_at) > 12 * 3_600_000;
  return (
    <section className="adm__shut paper" aria-labelledby="sheets-title" data-testid="sheet-checks">
      <h2 id="sheets-title">Official sheet check</h2>
      {q.isPending ? <p>Loading…</p> : !c ? <p>The report could not be loaded. Try again later.</p> : (
        <>
          {late ? <p role="alert"><b>The check has not run since {when(c.checked_at)}.</b></p> : null}
          {report.length ? (
            <ul className="adm__sheets">{report.map((d) => <li key={d.draw_id}><b>{name(d.draw_id)}</b> {WHY[d.outcome] ?? "Needs a look"}. Tried {d.tries} {d.tries === 1 ? "time" : "times"}.</li>)}</ul>
          ) : <p>Nothing needs you.</p>}
          {waiting.length ? <p>Waiting for a second look: {waiting.map((d) => name(d.draw_id)).join("; ")}.</p> : null}
          <p>Last check {when(c.checked_at)}.{late ? "" : ` Next check ${when(c.next_check_at)}.`}{online ? ` Nagaland's latest sheet came online at ${clock(online)}.` : ""}</p>
        </>
      )}
    </section>
  );
}
