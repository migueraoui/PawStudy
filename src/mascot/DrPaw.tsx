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
          <ellipse cx={cx} cy={cy} rx={7 * r} ry={9 * r} className="dp-ink" />
          <circle cx={cx + 2.4 + dx} cy={cy - 3 + dy} r={2.6} fill="#fff" />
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
 * Dr. Paw, the cat doctor: flat geometric SVG (no outlines) built from named groups so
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
        <ellipse className="dp-shadow" cx="100" cy="204" rx="46" ry="5" />
        <g className="dp-jump">
          {/* tail: one thick rounded stroke */}
          <g className="dp-tail">
            <path
              d="M136 188 C168 188 180 162 172 134 C168 122 171 110 179 105"
              className="dp-tail-path"
            />
          </g>

          {/* body: a capsule */}
          <g className="dp-body">
            <rect x="56" y="122" width="88" height="84" rx="42" className="dp-fur" />
            <circle cx="100" cy="170" r="24" className="dp-belly" />
            {hasCoat && (
              <g className="dp-coat">
                <path d="M57 152 Q58 127 84 122 L98 150 L98 205 L76 205 Q57 201 57 184 Z" />
                <path d="M143 152 Q142 127 116 122 L102 150 L102 205 L124 205 Q143 201 143 184 Z" />
                <path
                  className="dp-lapel"
                  d="M84 122 L98 150 L86 150 Z M116 122 L102 150 L114 150 Z"
                />
                <circle cx="94" cy="172" r="2.2" className="dp-button" />
                <circle cx="94" cy="186" r="2.2" className="dp-button" />
              </g>
            )}
            {hasBadge && (
              <g className="dp-badge">
                <rect x="82" y="139" width="26" height="10" rx="5" />
                <text x="95" y="146.1" textAnchor="middle">
                  Dr. Paw
                </text>
              </g>
            )}
            {/* feet */}
            <rect x="64" y="193" width="30" height="15" rx="7.5" className="dp-fur dp-foot" />
            <rect x="106" y="193" width="30" height="15" rx="7.5" className="dp-fur dp-foot" />
          </g>

          {/* stethoscope */}
          <g className={`dp-steth ${golden ? 'is-golden' : ''}`}>
            <path d="M80 127 Q74 152 92 160 Q101 164 104 157" className="dp-steth-tube" />
            <path d="M120 127 Q128 147 116 153" className="dp-steth-tube" />
            <circle cx="104" cy="159" r="7" className="dp-steth-head" />
            <circle cx="104" cy="159" r="2.8" className="dp-steth-inner" />
          </g>

          {/* head: rounded square, rounded-triangle ears */}
          <g className="dp-head">
            <g className="dp-ear-l">
              <path d="M58 76 L63 32 L94 58 Z" className="dp-fur dp-round" />
              <path d="M66 64 L68 46 L83 58 Z" className="dp-ear-in dp-round-sm" />
            </g>
            <g className="dp-ear-r">
              <path d="M142 76 L137 32 L106 58 Z" className="dp-fur dp-round" />
              <path d="M134 64 L132 46 L117 58 Z" className="dp-ear-in dp-round-sm" />
            </g>
            <rect x="44" y="48" width="112" height="88" rx="40" className="dp-fur" />
            <rect x="96.5" y="51" width="7" height="13" rx="3.5" className="dp-stripe" />
            <rect x="84" y="54" width="6" height="10" rx="3" className="dp-stripe" />
            <rect x="110" y="54" width="6" height="10" rx="3" className="dp-stripe" />
            <circle cx="92" cy="111" r="10" className="dp-muzzle" />
            <circle cx="108" cy="111" r="10" className="dp-muzzle" />
            <circle cx="66" cy="108" r="6.5" className="dp-blush" />
            <circle cx="134" cy="108" r="6.5" className="dp-blush" />
            <g className="dp-eyes">
              <Eye cx={78} kind={face.eyes} mirror={false} />
              <Eye cx={122} kind={face.eyes} mirror={true} />
            </g>
            <path d="M96 101 L104 101 L100 105.5 Z" className="dp-nose dp-round-sm" />
            <MouthShape kind={face.mouth} />
            {hasGlasses && (
              <g className="dp-glasses">
                <rect x="64" y="78" width="28" height="24" rx="9" />
                <rect x="108" y="78" width="28" height="24" rx="9" />
                <path d="M92 88 Q100 84 108 88" />
              </g>
            )}
            {hasMirror && (
              <g className="dp-mirror">
                <path d="M48 72 Q100 54 152 72" />
                <circle cx="100" cy="59" r="10" />
                <circle cx="100" cy="59" r="3" className="dp-mirror-hole" />
              </g>
            )}
            {hasCap && (
              <g className="dp-cap">
                <path d="M48 70 Q50 34 100 32 Q150 34 152 70 Q100 58 48 70 Z" />
                <path d="M150 66 Q160 72 158 84 M150 66 Q163 66 166 76" className="dp-cap-tie" />
              </g>
            )}
          </g>
          {/* arms: capsules with round paws */}
          <g className="dp-arm-l">
            <rect
              x="55"
              y="155"
              width="22"
              height="34"
              rx="11"
              className={hasCoat ? 'dp-sleeve' : 'dp-fur'}
            />
            <circle cx="67" cy="188" r="10" className="dp-fur dp-paw" />
          </g>
          <g className="dp-arm-r">
            <rect
              x="123"
              y="155"
              width="22"
              height="34"
              rx="11"
              className={hasCoat ? 'dp-sleeve' : 'dp-fur'}
            />
            <circle cx="133" cy="188" r="10" className="dp-fur dp-paw" />
            <g className="dp-hammer">
              <path d="M133 186 L150 150" className="dp-hammer-handle" />
              <path d="M142 146 L158 154 L152 140 Z" className="dp-hammer-head dp-round-sm" />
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
