import type { CSSProperties } from 'react';
import './bossMonster.css';

/** Body / shade pairs: one per boss, picked from the course id (bossLook). */
// keep BOSS_COLORS (bossRules) equal to the number of pairs
const COLORS = [
  ['#7cc576', '#4f9a4a'],
  ['#a983dd', '#7a55b3'],
  ['#4fb8ac', '#2f8a80'],
  ['#f2a65a', '#c97a2e'],
  ['#6fa8ea', '#4479bd'],
  ['#ec86b6', '#c25a8b'],
  ['#b9d66a', '#8aa83f'],
  ['#f2877a', '#c75a4d'],
] as const;

export type BossState = 'enter' | 'idle' | 'hit' | 'attack' | 'laugh' | 'ko';
type Face = 'grumpy' | 'rage' | 'hit' | 'laugh' | 'ko';

const FACE: Record<BossState, Face> = {
  enter: 'grumpy',
  idle: 'grumpy',
  hit: 'hit',
  attack: 'laugh',
  laugh: 'laugh',
  ko: 'ko',
};

const SPIKES = [36, 72, 108, 144, 180, 216, 252, 288, 324];

function Eyes({ face }: { face: Face }) {
  switch (face) {
    case 'hit':
      return (
        <g className="bm-line">
          <path d="M68 96 L86 106 L68 116" />
          <path d="M132 96 L114 106 L132 116" />
        </g>
      );
    case 'laugh':
      return (
        <g className="bm-line">
          <path d="M68 110 Q79 94 90 110" />
          <path d="M110 110 Q121 94 132 110" />
        </g>
      );
    case 'ko':
      return (
        <g className="bm-line">
          <path d="M70 98 L88 114 M88 98 L70 114" />
          <path d="M112 98 L130 114 M130 98 L112 114" />
        </g>
      );
    default:
      return (
        <g>
          <ellipse cx="80" cy="106" rx="13" ry="14" className="bm-eye-white" />
          <ellipse cx="120" cy="106" rx="13" ry="14" className="bm-eye-white" />
          {/* looking at Dr. Paw, on the left */}
          <circle cx="75" cy="109" r={face === 'rage' ? 5 : 6.5} className="bm-ink" />
          <circle cx="115" cy="109" r={face === 'rage' ? 5 : 6.5} className="bm-ink" />
          <circle cx="73" cy="106" r="2" fill="#fff" />
          <circle cx="113" cy="106" r="2" fill="#fff" />
          <g className="bm-line bm-brows">
            {face === 'rage' ? (
              <>
                <path d="M62 82 L94 97" />
                <path d="M106 97 L138 82" />
              </>
            ) : (
              <>
                <path d="M64 88 L93 96" />
                <path d="M107 96 L136 88" />
              </>
            )}
          </g>
        </g>
      );
  }
}

function Mouth({ face }: { face: Face }) {
  switch (face) {
    case 'hit':
      return <ellipse cx="100" cy="138" rx="9" ry="11" className="bm-ink" />;
    case 'laugh':
      return (
        <g>
          <path d="M76 126 Q100 164 124 126 Z" className="bm-ink" />
          <ellipse cx="100" cy="146" rx="10" ry="6" className="bm-tongue" />
        </g>
      );
    case 'ko':
      return (
        <g>
          <path d="M82 136 Q91 130 100 136 Q109 142 118 136" className="bm-line" />
          <ellipse cx="108" cy="143" rx="6" ry="7" className="bm-tongue" />
        </g>
      );
    default:
      return (
        <g>
          <path d="M80 130 Q100 152 120 130 Q100 139 80 130 Z" className="bm-ink" />
          <path d="M88 133 L92 140 L96 134 Z M104 134 L108 140 L112 133 Z" fill="#fff" />
        </g>
      );
  }
}

/**
 * The boss: a grumpy, crowned microbe (flat SVG). Each state animates only
 * transform/opacity (bossMonster.css), like Dr. Paw.
 */
export function BossMonster({
  color = 0,
  state = 'idle',
  rage = false,
  size = 120,
  animated = true,
  silhouette = false,
  className,
  style,
}: {
  color?: number;
  state?: BossState;
  /** low on health: angrier face, redder, faster */
  rage?: boolean;
  size?: number;
  animated?: boolean;
  /** locked boss: a dark shape only */
  silhouette?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const [body, dark] = COLORS[color % COLORS.length] ?? COLORS[0];
  const base = FACE[state];
  const face: Face = base === 'grumpy' && rage ? 'rage' : base;
  return (
    <svg
      className={`boss ${className ?? ''}`}
      data-state={state}
      data-rage={rage || undefined}
      data-animated={animated}
      data-silhouette={silhouette || undefined}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      style={{ ...style, '--bm-body': body, '--bm-dark': dark } as CSSProperties}
      aria-hidden
    >
      <ellipse className="bm-shadow" cx="100" cy="190" rx="52" ry="7" />
      <g className="bm-root">
        <g className="bm-spikes">
          {SPIKES.map((a) => (
            <g key={a} transform={`rotate(${a} 100 108)`}>
              <rect x="95" y="30" width="10" height="20" rx="5" className="bm-dark" />
              <circle cx="100" cy="29" r="9" className="bm-knob" />
            </g>
          ))}
        </g>
        <circle cx="100" cy="108" r="64" className="bm-body" />
        <ellipse
          cx="74"
          cy="80"
          rx="16"
          ry="9"
          transform="rotate(-35 74 80)"
          className="bm-shine"
        />
        <circle cx="138" cy="130" r="8" className="bm-dark bm-spot" />
        <circle cx="66" cy="144" r="5" className="bm-dark bm-spot" />
        <circle cx="132" cy="78" r="4.5" className="bm-dark bm-spot" />
        <g className="bm-crown">
          <path d="M74 52 L70 22 L87 36 L100 14 L113 36 L130 22 L126 52 Z" />
          <rect x="73" y="45" width="54" height="9" rx="4" />
          <circle cx="70" cy="22" r="4" className="bm-gem" />
          <circle cx="100" cy="14" r="4.5" className="bm-gem bm-gem-b" />
          <circle cx="130" cy="22" r="4" className="bm-gem" />
        </g>
        <circle cx="60" cy="128" r="8" className="bm-cheek" />
        <circle cx="140" cy="128" r="8" className="bm-cheek" />
        <Eyes face={face} />
        <Mouth face={face} />
        {face === 'rage' && (
          <g className="bm-vein">
            <path d="M138 58 q6 4 0 10 M148 58 q-6 4 0 10 M138 58 q5 -6 10 0 M138 68 q5 6 10 0" />
          </g>
        )}
        <circle cx="100" cy="108" r="66" className="bm-flash" />
      </g>
      <g className="bm-dizzy">
        <path d="M60 40 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" />
        <path d="M100 24 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" />
        <path d="M140 40 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" />
      </g>
    </svg>
  );
}
