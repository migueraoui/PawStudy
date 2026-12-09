import type { SVGProps } from 'react';
import { EARPIECE, PAD, PAD_ROUND, TOES, TUBE_COMPACT, TUBE_FULL, TUBE_WIDTH } from './logoShapes';

/**
 * PawStudy mark, flat geometric: four round toe beans, a rounded-triangle
 * main pad and a stethoscope tube that ends in a heartbeat line.
 * Shapes live in ./logoShapes (shared with the icon generator).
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
        {TOES.map(([cx, cy, r]) => (
          <circle key={`${cx}`} cx={cx} cy={cy} r={r} />
        ))}
        <path d={PAD} stroke={pad} strokeWidth={PAD_ROUND} strokeLinejoin="round" />
      </g>
      <path
        d={compact ? TUBE_COMPACT : TUBE_FULL}
        fill="none"
        stroke={tube}
        strokeWidth={TUBE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={EARPIECE[0]} cy={EARPIECE[1]} r={EARPIECE[2]} fill={tube} />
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
