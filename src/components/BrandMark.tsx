/**
 * The official Dear Draw brand mark, Split D (D13, decided 19 December 2026):
 * a solid D split into two offset halves. Geometry is copied unchanged from
 * the sign-in prototype (ccr-73526e46-ds8xb1, commit c8a4b3a). Single colour:
 * it takes the current text colour and is never recoloured with status
 * colours (docs/DESIGN_SYSTEM.md §8).
 */
export const SPLIT_D_TOP = "M12 16H40A32 32 0 0 1 72 48H12Z";
export const SPLIT_D_BOTTOM = "M28 54H88A32 32 0 0 1 56 86H28Z";

export interface BrandMarkProps {
  size?: number;
  /** Accessible name. Omit when the mark sits next to the visible "Dear Draw" name. */
  title?: string | undefined;
  className?: string | undefined;
}

export function BrandMark({ size = 28, title, className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={SPLIT_D_TOP} fill="currentColor" />
      <path d={SPLIT_D_BOTTOM} fill="currentColor" />
    </svg>
  );
}
