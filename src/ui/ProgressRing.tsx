/** Small circular progress (decorative ring + visible label). */
export function ProgressRing({
  ratio,
  size = 40,
  label,
}: {
  ratio: number;
  size?: number;
  label?: string;
}) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, ratio));
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={label}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--xp-track)" strokeWidth="5" />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke="var(--primary-fg)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${c * v} ${c}`}
        transform="rotate(-90 20 20)"
        style={{ transition: 'stroke-dasharray 600ms var(--ease-out)' }}
      />
      {label && (
        <text
          x="20"
          y="23.5"
          textAnchor="middle"
          fontSize="9"
          fontWeight="800"
          fill="var(--text)"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
