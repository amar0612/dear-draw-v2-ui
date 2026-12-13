/** Shown wherever frequencies or patterns are displayed. */
export function IndependenceNote() {
  return (
    <p className="note note--caution" data-testid="independence-note">
      Every draw is independent. How often a number appeared in the past does not make it more or less likely to be drawn again. These figures only
      describe published results.
    </p>
  );
}
