import type { CSSProperties } from 'react';
import './kitten.css';

export type KittenPose = 'walk' | 'trot' | 'run' | 'sit' | 'bat' | 'nap' | 'look' | 'slide';
export type KittenCoat = 'ginger' | 'grey' | 'cream' | 'black' | 'theme';

interface KittenProps {
  pose?: KittenPose;
  coat?: KittenCoat;
  size?: number;
  /** carries a small flashcard on its back */
  carry?: boolean;
  /** wears a stethoscope that drags behind */
  steth?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Side-view kitten (faces right). Legs, tail and head are separate groups so
 * walk / run cycles are pure CSS transform keyframes (see kitten.css).
 */
export function Kitten({
  pose = 'walk',
  coat = 'ginger',
  size = 64,
  carry,
  steth,
  className,
  style,
}: KittenProps) {
  return (
    <svg
      className={`kitten ${className ?? ''}`}
      data-pose={pose}
      data-coat={coat}
      viewBox="-6 -8 112 76"
      width={size}
      height={(size * 76) / 112}
      style={style}
      aria-hidden
    >
      <g className="kt-all">
        <ellipse className="kt-shadow" cx="48" cy="62" rx="30" ry="3" />
        <g className="kt-bob">
          <g className="kt-tail">
            <path d="M22 32 C10 30 4 22 6 10" />
          </g>
          {/* far legs (darker) */}
          <g className="kt-leg kt-b2 kt-far">
            <rect x="27" y="36" width="8" height="22" rx="4" />
          </g>
          <g className="kt-leg kt-f2 kt-far">
            <rect x="63" y="36" width="8" height="22" rx="4" />
          </g>
          <g className="kt-torso">
            <ellipse className="kt-fur" cx="46" cy="36" rx="27" ry="14" />
            <path className="kt-stripes" d="M36 24 q2 5 0 9 M46 22 q2 6 0 10 M56 24 q2 5 0 9" />
            {carry && (
              <g className="kt-card">
                <rect x="28" y="6" width="38" height="24" rx="4" />
                <path d="M34 14 h24 M34 20 h16" />
              </g>
            )}
          </g>
          {/* near legs */}
          <g className="kt-leg kt-b1">
            <rect x="31" y="37" width="8" height="22" rx="4" />
          </g>
          <g className="kt-leg kt-f1">
            <rect x="67" y="37" width="8" height="22" rx="4" />
          </g>
          <g className="kt-head">
            <path className="kt-fur" d="M66 14 L68 -2 L78 9 Z M84 9 L92 -3 L94 14 Z" />
            <path className="kt-ear-in" d="M69 10 L70 2 L75 9 Z M86 9 L91 2 L92 11 Z" />
            <circle className="kt-fur" cx="80" cy="22" r="15" />
            <ellipse className="kt-muzzle" cx="88" cy="27" rx="7" ry="5" />
            <g className="kt-eye-open">
              <ellipse cx="84" cy="19" rx="2.6" ry="3.4" className="kt-ink" />
              <circle cx="85" cy="17.8" r="1" fill="#fff" />
            </g>
            <path className="kt-eye-closed" d="M81 20 q3 2.5 6 0" />
            <path className="kt-nose" d="M93 24 l2.5 0 l-1.2 2 z" />
            <path className="kt-mouth" d="M91 28 q1.5 1.5 3 0" />
            <ellipse className="kt-blush" cx="84" cy="27" rx="3" ry="2" />
            <path className="kt-whisk" d="M92 27 l9 -2 M92 29 l9 1" />
          </g>
          {steth && (
            <g className="kt-steth">
              <path d="M70 32 Q60 44 46 44 Q24 46 6 54" />
              <circle cx="4" cy="55" r="3.5" />
            </g>
          )}
        </g>
        <g className="kt-zzz">
          <text x="92" y="4">
            z
          </text>
          <text x="100" y="-4">
            z
          </text>
        </g>
      </g>
    </svg>
  );
}
