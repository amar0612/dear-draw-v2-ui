/** "On this page" buttons that scroll to each section. Scrolls rather than using URL anchors, so routing is untouched. */
export function PageJump({ items }: { items: Array<{ id: string; label: string }> }) {
  return (
    <nav className="page-jump" aria-label="On this page">
      <span className="hud-label">On this page</span>
      <div className="page-jump__list">
        {items.map((it) => (
          <button key={it.id} type="button" className="chip" onClick={() => document.getElementById(it.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            {it.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
