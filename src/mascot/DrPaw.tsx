import type { CSSProperties } from 'react';
import './drpaw.css';

export type MascotState =
  | 'idle'
  | 'thinking'
  | 'reveal'
  | 'again'
  | 'hard'
  | 'good'
  | 'easy'
  | 'streak'
  | 'levelUp'
  | 'sleep'
  | 'curious'
  | 'wink'
  | 'hammer';

interface DrPawProps {
  state?: MascotState;
  /** Career level 1–7: unlocks coat, badge, cap, head mirror, glasses, golden stethoscope. */
  level?: number;
  size?: number;
  /** false → static pose (reduced motion / « mascotte animée » off) */
  animated?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Accessible label. Omit when the mascot is purely decorative. */
  label?: string;
}

type Eyes = 'open' | 'happy' | 'closed' | 'sad' | 'wide' | 'wink' | 'up' | 'side';
type Mouth = 'smile' | 'open' | 'sad' | 'nervous' | 'o' | 'flat';

const FACE: Record<MascotState, { eyes: Eyes; mouth: Mouth }> = {
  idle: { eyes: 'open', mouth: 'smile' },
  thinking: { eyes: 'up', mouth: 'flat' },
  reveal: { eyes: 'wide', mouth: 'o' },
  again: { eyes: 'sad', mouth: 'sad' },
  hard: { eyes: 'open', mouth: 'nervous' },
  good: { eyes: 'happy', mouth: 'smile' },
  easy: { eyes: 'happy', mouth: 'open' },
  streak: { eyes: 'happy', mouth: 'open' },
  levelUp: { eyes: 'happy', mouth: 'open' },
  sleep: { eyes: 'closed', mouth: 'flat' },
  curious: { eyes: 'side', mouth: 'o' },
  wink: { eyes: 'wink', mouth: 'smile' },
  hammer: { eyes: 'open', mouth: 'smile' },
};

function Eye({ cx, kind, mirror }: { cx: number; kind: Eyes; mirror: boolean }) {
  const cy = 90;
  switch (kind) {
    case 'happy':
      return (
        <path className="dp-line" d={`M${cx - 8} ${cy + 2} Q${cx} ${cy - 8} ${cx + 8} ${cy + 2}`} />
      );
    case 'closed':
      return <path className="dp-line" d={`M${cx - 8} ${cy} Q${cx} ${cy + 6} ${cx + 8} ${cy}`} />;
    case 'wink':
      return mirror ? (
        <Eye cx={cx} kind="open" mirror={false} />
      ) : (
        <path className="dp-line" d={`M${cx - 8} ${cy + 1} Q${cx} ${cy - 7} ${cx + 8} ${cy + 1}`} />
      );
    default: {
      const dx = kind === 'up' ? 1.5 : kind === 'side' ? -2.5 : 0;
      const dy = kind === 'up' ? -3 : kind === 'side' ? 1.5 : 0;
      const r = kind === 'wide' ? 1.15 : 1;
      return (
        <g className="dp-eye">
          <ellipse cx={cx} cy={cy} rx={7.5 * r} ry={9.5 * r} fill="#2b1d1d" />
          <circle cx={cx + 2.5 + dx} cy={cy - 3 + dy} r={2.8} fill="#fff" />
          <circle cx={cx - 2 + dx} cy={cy + 3 + dy} r={1.2} fill="#fff" opacity={0.8} />
          {kind === 'sad' && (
            <path
              className="dp-line"
              d={
                mirror
                  ? `M${cx - 9} ${cy - 16} L${cx + 7} ${cy - 13}`
                  : `M${cx - 7} ${cy - 13} L${cx + 9} ${cy - 16}`
              }
            />
          )}
        </g>
      );
    }
  }
}

function MouthShape({ kind }: { kind: Mouth }) {
  switch (kind) {
    case 'open':
      return (
        <path
          d="M91 107 Q100 104 109 107 Q107 119 100 119 Q93 119 91 107 Z"
          fill="#8a2d3b"
          className="dp-mouth-fill"
        />
      );
    case 'sad':
      return <path className="dp-line" d="M93 113 Q100 106 107 113" />;
    case 'nervous':
      return <path className="dp-line" d="M90 110 L94 107 L98 111 L102 107 L106 111 L110 108" />;
    case 'o':
      return <ellipse cx="100" cy="110" rx="3.5" ry="4.5" fill="#8a2d3b" />;
    case 'flat':
      return <path className="dp-line" d="M95 109 Q100 111 105 109" />;
    default:
      return <path className="dp-line" d="M91 106 Q95.5 112 100 106 Q104.5 112 109 106" />;
  }
}

/**
 * Dr. Paw, the cat doctor. Original SVG character built from named groups so
 * each state only animates transform/opacity (see drpaw.css).
 */
export function DrPaw({
  state = 'idle',
  level = 1,
  size = 120,
  animated = true,
  className,
  style,
  label,
}: DrPawProps) {
  const face = FACE[state];
  const hasCoat = level >= 2;
  const hasBadge = level >= 3;
  const hasCap = level >= 4;
  const hasMirror = level >= 5;
  const hasGlasses = level >= 6;
  const golden = level >= 7;

  return (
    <svg
      className={`drpaw ${className ?? ''}`}
      data-state={state}
      data-animated={animated}
      viewBox="0 0 200 210"
      width={size}
      height={(size * 210) / 200}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g className="dp-root">
        <ellipse className="dp-shadow" cx="100" cy="203" rx="52" ry="6" />
        <g className="dp-jump">
          {/* tail */}
          <g className="dp-tail">
            <path
              d="M138 182 C176 182 186 150 172 120 C166 108 170 96 178 92"
              className="dp-tail-path"
            />
          </g>

          {/* body */}
          <g className="dp-body">
            <ellipse cx="100" cy="162" rx="46" ry="38" className="dp-fur" />
            <ellipse cx="100" cy="166" rx="26" ry="24" className="dp-belly" />
            {hasCoat && (
              <g className="dp-coat">
                <path d="M56 160 Q56 132 82 124 L96 150 L94 198 Q70 198 56 190 Z" />
                <path d="M144 160 Q144 132 118 124 L104 150 L106 198 Q130 198 144 190 Z" />
                <path
                  className="dp-coat-line"
                  d="M82 124 L90 142 L84 146 M118 124 L110 142 L116 146"
                />
                <circle cx="96" cy="172" r="1.8" className="dp-button" />
                <circle cx="96" cy="184" r="1.8" className="dp-button" />
              </g>
            )}
            {hasBadge && (
              <g className="dp-badge">
                <rect x="112" y="152" width="26" height="12" rx="3" />
                <text x="125" y="160.5" textAnchor="middle">
                  Dr. Paw
                </text>
              </g>
            )}
            {/* feet */}
            <ellipse cx="80" cy="198" rx="15" ry="8" className="dp-fur" />
            <ellipse cx="120" cy="198" rx="15" ry="8" className="dp-fur" />
            <path className="dp-toe" d="M76 196 v4 M84 196 v4 M116 196 v4 M124 196 v4" />
          </g>

          {/* stethoscope */}
          <g className={`dp-steth ${golden ? 'is-golden' : ''}`}>
            <path d="M78 126 Q74 150 90 160 Q100 166 104 156" className="dp-steth-tube" />
            <path d="M122 126 Q128 146 116 152" className="dp-steth-tube" />
            <circle cx="104" cy="158" r="6" className="dp-steth-head" />
            <circle cx="104" cy="158" r="2.5" className="dp-steth-inner" />
          </g>

          {/* head */}
          <g className="dp-head">
            <g className="dp-ear-l">
              <path d="M54 76 L60 26 L94 56 Z" className="dp-fur" />
              <path d="M61 66 L64 40 L84 58 Z" className="dp-ear-in" />
            </g>
            <g className="dp-ear-r">
              <path d="M146 76 L140 26 L106 56 Z" className="dp-fur" />
              <path d="M139 66 L136 40 L116 58 Z" className="dp-ear-in" />
            </g>
            <ellipse cx="100" cy="90" rx="54" ry="44" className="dp-fur" />
            <path
              d="M58 104 Q48 112 52 120 Q62 118 66 112 Z M142 104 Q152 112 148 120 Q138 118 134 112 Z"
              className="dp-fur"
            />
            <path className="dp-stripe" d="M100 48 v12 M88 50 l3 10 M112 50 l-3 10" />
            <ellipse cx="100" cy="108" rx="18" ry="12" className="dp-muzzle" />
            <ellipse cx="70" cy="106" rx="8" ry="5" className="dp-blush" />
            <ellipse cx="130" cy="106" rx="8" ry="5" className="dp-blush" />
            <g className="dp-eyes">
              <Eye cx={78} kind={face.eyes} mirror={false} />
              <Eye cx={122} kind={face.eyes} mirror={true} />
            </g>
            <path d="M96 100 L104 100 L100 105 Z" className="dp-nose" />
            <MouthShape kind={face.mouth} />
            <path
              className="dp-whisker"
              d="M74 104 L48 100 M74 109 L48 112 M126 104 L152 100 M126 109 L152 112"
            />
            {hasGlasses && (
              <g className="dp-glasses">
                <circle cx="78" cy="90" r="13" />
                <circle cx="122" cy="90" r="13" />
                <path d="M91 89 Q100 84 109 89" />
              </g>
            )}
            {hasMirror && (
              <g className="dp-mirror">
                <path d="M50 70 Q100 52 150 70" />
                <circle cx="100" cy="58" r="10" />
                <circle cx="100" cy="58" r="3" className="dp-mirror-hole" />
              </g>
            )}
            {hasCap && (
              <g className="dp-cap">
                <path d="M54 66 Q58 34 100 32 Q142 34 146 66 Q100 54 54 66 Z" />
                <path d="M146 64 Q158 70 156 82 M146 64 Q160 64 164 74" className="dp-cap-tie" />
              </g>
            )}
          </g>
          {/* arms */}
          <g className="dp-arm-l">
            <ellipse
              cx="66"
              cy="172"
              rx="11"
              ry="16"
              className={hasCoat ? 'dp-sleeve' : 'dp-fur'}
            />
            <ellipse cx="68" cy="186" rx="10" ry="8" className="dp-fur" />
          </g>
          <g className="dp-arm-r">
            <ellipse
              cx="134"
              cy="172"
              rx="11"
              ry="16"
              className={hasCoat ? 'dp-sleeve' : 'dp-fur'}
            />
            <ellipse cx="132" cy="186" rx="10" ry="8" className="dp-fur" />
            <g className="dp-hammer">
              <path d="M132 186 L150 150" className="dp-hammer-handle" />
              <path d="M142 146 L158 154 L152 140 Z" className="dp-hammer-head" />
            </g>
          </g>
        </g>

        {/* props shown by state */}
        <g className="dp-props">
          <path className="dp-sweat" d="M150 62 Q156 72 150 76 Q144 72 150 62 Z" />
          <g className="dp-purr">
            <path d="M36 92 Q30 100 36 108" />
            <path d="M28 88 Q20 100 28 112" />
            <path d="M164 92 Q170 100 164 108" />
            <path d="M172 88 Q180 100 172 112" />
          </g>
          <g className="dp-sparkles">
            <path d="M30 40 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z" />
            <path d="M168 30 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" />
            <path d="M176 118 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" />
            <path d="M22 130 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" />
          </g>
          <g className="dp-zzz">
            <text x="150" y="50">
              z
            </text>
            <text x="162" y="36">
              z
            </text>
            <text x="174" y="22">
              Z
            </text>
          </g>
          <g className="dp-confetti">
            <circle cx="40" cy="30" r="4" />
            <circle cx="160" cy="24" r="4" />
            <rect x="24" y="70" width="7" height="7" rx="1" />
            <rect x="170" y="64" width="7" height="7" rx="1" />
            <circle cx="70" cy="14" r="3" />
            <circle cx="132" cy="10" r="3" />
          </g>
          <g className="dp-flying-cap">
            <path d="M80 30 Q84 14 100 13 Q116 14 120 30 Q100 24 80 30 Z" />
          </g>
        </g>
      </g>
    </svg>
  );
}
