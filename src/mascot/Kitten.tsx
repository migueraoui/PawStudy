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
            <path d="M22 33 C10 31 4 22 7 10" />
          </g>
          {/* far legs (darker) */}
          <g className="kt-leg kt-b2 kt-far">
            <rect x="27" y="36" width="8" height="22" rx="4" />
          </g>
          <g className="kt-leg kt-f2 kt-far">
            <rect x="63" y="36" width="8" height="22" rx="4" />
          </g>
          <g className="kt-torso">
            <rect className="kt-fur" x="19" y="22" width="56" height="28" rx="14" />
            <rect className="kt-stripes" x="34" y="22" width="4" height="9" rx="2" />
            <rect className="kt-stripes" x="44" y="22" width="4" height="11" rx="2" />
            <rect className="kt-stripes" x="54" y="22" width="4" height="9" rx="2" />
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
            <path className="kt-fur kt-round" d="M67 13 L69 0 L78 9 Z M84 9 L91 -1 L93 13 Z" />
            <path className="kt-ear-in" d="M70 9 L71 3 L75 8 Z M86 8 L90 3 L91 10 Z" />
            <rect className="kt-fur" x="65" y="7" width="31" height="29" rx="12" />
            <circle className="kt-muzzle" cx="86.5" cy="27.5" r="4.6" />
            <circle className="kt-muzzle" cx="92" cy="27.5" r="4.6" />
            <g className="kt-eye-open">
              <ellipse cx="85" cy="19" rx="2.8" ry="3.6" className="kt-ink" />
              <circle cx="86" cy="17.6" r="1.1" fill="#fff" />
            </g>
            <path className="kt-eye-closed" d="M81 20 q3 2.5 6 0" />
            <path className="kt-nose" d="M93 24 l2.5 0 l-1.2 2 z" />
            <path className="kt-mouth" d="M91 28 q1.5 1.5 3 0" />
            <ellipse className="kt-blush" cx="84" cy="27" rx="3" ry="2" />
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
