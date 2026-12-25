import { useQuery } from "@tanstack/react-query";
import { formatDrawDate } from "../../domain/time";
import { askVisitors, VISITORS_URL } from "../../visitors/visitors";

/** The real visitor numbers, however small. Home hides them until they reach a minimum. */
export function VisitorCard({ url = VISITORS_URL }: { url?: string }) {
  const q = useQuery({ queryKey: ["visitors", url], queryFn: () => askVisitors(url), enabled: url !== "", refetchInterval: 180_000 });
  if (!url) return null;
  const v = q.data, n = (x: number) => x.toLocaleString("en-IN");
  return (
    <section className="adm__shut paper" aria-labelledby="visitors-title" data-testid="visitor-card">
      <h2 id="visitors-title">Visitors</h2>
      {q.isPending ? <p>Loading…</p> : !v ? <p>The counter did not answer. Try again later.</p> : (
        <><p><b>{n(v.now)}</b> viewing now. <b>{n(v.today)}</b> {v.today === 1 ? "visit" : "visits"} today.</p>
          <p><b>{n(v.visits)}</b> in total{v.since ? `, since ${formatDrawDate(v.since, "short")}` : ""}. Each browser counts once a day.</p></>
      )}
    </section>
  );
}
