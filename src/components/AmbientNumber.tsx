/**
 * A result number whose digits light up one after another, first to last,
 * in a slow repeating wave. Screen readers get the plain number once.
 */
export function AmbientNumber({ value, label, testId }: { value: string; label?: string; testId?: string }) {
  let i = 0;
  return (
    <span className="amb-num" data-testid={testId}>
      <span className="visually-hidden">{label ? `${label}: ` : ""}{value}</span>
      <span aria-hidden="true">
        {Array.from(value).map((ch, k) =>
          ch === " " ? (
            <span key={k} className="amb-num__gap" />
          ) : (
            <span key={k} className="amb-num__ch" style={{ ["--i" as string]: i++ }}>
              {ch}
            </span>
          )
        )}
      </span>
    </span>
  );
}
