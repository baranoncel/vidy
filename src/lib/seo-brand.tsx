/** The Vidy mark, as drawn in public/vidy.svg, for ImageResponse routes (logo, social previews). */
export const BRAND = { signal: "#DFFF1A", ink: "#09090b" } as const;

export function BrandMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="9" fill={BRAND.signal} />
      <path d="M6.5 8.5h8.3L16 12.2 17.2 8.5h8.3L16 24.8z" fill={BRAND.ink} />
    </svg>
  );
}
