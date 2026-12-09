import type { SVGProps } from 'react';

/**
 * PawStudy mark: four toe beans, a heart-shaped main pad and a stethoscope
 * tube that ends in a brain-wave line. Phase 1 version of the concept in
 * docs/sketches/logo-concepts.svg (final art in Phase 2).
 *
 * Colours come from CSS variables so it adapts to the theme; pass `mono`
 * for a single-colour version using currentColor.
 */
interface LogoMarkProps extends SVGProps<SVGSVGElement> {
  size?: number;
  mono?: boolean;
  /** drop the ECG tail for very small sizes (favicon) */
  compact?: boolean;
  title?: string;
}

export function LogoMark({
  size = 64,
  mono = false,
  compact = false,
  title,
  ...rest
}: LogoMarkProps) {
  const pad = mono ? 'currentColor' : 'var(--logo-pad, var(--paw))';
  const tube = mono ? 'currentColor' : 'var(--logo-tube, var(--silver))';
  return (
    <svg
      viewBox="-60 -66 132 116"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      {...rest}
    >
      <g fill={pad}>
        <ellipse cx="-30" cy="-34" rx="9" ry="12" transform="rotate(-25 -30 -34)" />
        <ellipse cx="-11" cy="-48" rx="9" ry="12" transform="rotate(-8 -11 -48)" />
        <ellipse cx="11" cy="-48" rx="9" ry="12" transform="rotate(8 11 -48)" />
        <ellipse cx="30" cy="-34" rx="9" ry="12" transform="rotate(25 30 -34)" />
        <path d="M0 26 C-30 6 -36 -12 -24 -20 C-14 -26 -4 -20 0 -12 C4 -20 14 -26 24 -20 C36 -12 30 6 0 26 Z" />
      </g>
      <g fill="none" stroke={tube} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path
          d={
            compact
              ? 'M-44 -6 C-50 26 -22 46 6 44 C22 43 30 38 34 32'
              : 'M-44 -6 C-50 26 -22 46 6 44 C22 43 30 38 34 32 L40 32 L44 24 L49 42 L54 18 L58 32 L66 32'
          }
        />
        <circle cx="-44" cy="-10" r="5" />
      </g>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className} style={{ fontFamily: 'var(--font-display)', fontWeight: 800 }}>
      PawStudy
    </span>
  );
}
