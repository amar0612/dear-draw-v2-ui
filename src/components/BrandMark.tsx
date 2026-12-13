/** The Dear Draw mark: a solid D split in two, the halves offset. Inherits currentColor. */
export function BrandMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 100 100"
      role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path className="bm-top" d="M12 16H40A32 32 0 0 1 72 48H12Z" fill="currentColor" />
      <path className="bm-bot" d="M28 54H88A32 32 0 0 1 56 86H28Z" fill="currentColor" />
    </svg>
  );
}
