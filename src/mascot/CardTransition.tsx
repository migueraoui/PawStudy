import { Kitten } from './Kitten';
import { TRANSITION_MS, type TransitionVariant } from './transitions';
import './transitions.css';

/**
 * Decorative cats crossing the card stage while the next card comes in.
 * Purely visual: input is never blocked, and the parent unmounts it on skip.
 */
export function CardTransition({ variant }: { variant: TransitionVariant }) {
  const style = { '--tr-ms': `${TRANSITION_MS[variant]}ms` } as React.CSSProperties;
  return (
    <div className="card-transition" data-variant={variant} style={style} aria-hidden>
      {variant === 'walkPush' && (
        <div className="tr-runner">
          <Kitten pose="walk" coat="theme" size={72} />
        </div>
      )}
      {variant === 'stethDrag' && (
        <div className="tr-runner">
          <Kitten pose="walk" coat="grey" size={72} steth />
        </div>
      )}
      {variant === 'trotCarry' && (
        <div className="tr-runner">
          <Kitten pose="trot" coat="ginger" size={76} carry />
        </div>
      )}
      {variant === 'slide' && (
        <div className="tr-runner">
          <Kitten pose="slide" coat="cream" size={76} />
        </div>
      )}
      {variant === 'chasePaw' && (
        <>
          <div className="tr-runner tr-lead">
            <svg viewBox="-40 -56 80 86" width="26" height="28" className="tr-pawprint">
              <ellipse cx="-26" cy="-26" rx="8" ry="10.5" />
              <ellipse cx="-9" cy="-40" rx="8" ry="10.5" />
              <ellipse cx="9" cy="-40" rx="8" ry="10.5" />
              <ellipse cx="26" cy="-26" rx="8" ry="10.5" />
              <path d="M0 24 C-28 6 -32 -10 -21 -17 C-12 -22 -4 -17 0 -10 C4 -17 12 -22 21 -17 C32 -10 28 6 0 24 Z" />
            </svg>
          </div>
          <div className="tr-runner">
            <Kitten pose="run" coat="black" size={70} />
          </div>
        </>
      )}
      {variant === 'kittenRun' && (
        <>
          <div className="tr-runner tr-k1">
            <Kitten pose="run" coat="ginger" size={60} />
          </div>
          <div className="tr-runner tr-k2">
            <Kitten pose="run" coat="cream" size={52} />
          </div>
          <div className="tr-runner tr-k3">
            <Kitten pose="run" coat="grey" size={56} />
          </div>
        </>
      )}
    </div>
  );
}
