import { useEffect, useState } from 'react';
import { Kitten } from './Kitten';
import type { PlayLoopKind } from './transitions';
import './transitions.css';

/** Calm idle-play scene beside Dr. Paw while the user thinks (starts after ~1.5 s, CSS delay). */
export function PlayLoop({ kind }: { kind: PlayLoopKind }) {
  // The napping kitten wakes up after a few seconds.
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (kind !== 'nap') return;
    const timer = window.setTimeout(() => setAwake(true), 4500);
    return () => window.clearTimeout(timer);
  }, [kind]);

  if (kind === 'hammer') return null; // played by Dr. Paw himself
  return (
    <div className="play-loop" data-kind={kind} aria-hidden>
      {kind === 'yarn' && (
        <>
          <Kitten pose="bat" coat="ginger" size={64} />
          <svg className="pl-yarn" viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="10" />
            <path d="M4 9 Q12 13 20 8 M3 14 Q12 18 21 13 M8 3 Q11 12 9 21" />
          </svg>
        </>
      )}
      {kind === 'tail' && (
        <div className="pl-spin">
          <Kitten pose="trot" coat="cream" size={58} />
        </div>
      )}
      {kind === 'leaf' && (
        <>
          <Kitten pose="look" coat="grey" size={62} />
          <svg className="pl-leaf" viewBox="0 0 24 24" width="18" height="18">
            <path d="M4 20 C4 8 12 3 21 3 C21 13 15 20 4 20 Z M4 20 L14 10" />
          </svg>
        </>
      )}
      {kind === 'question' && (
        <>
          <Kitten pose="look" coat="black" size={62} />
          <span className="pl-question">?</span>
        </>
      )}
      {kind === 'nap' && <Kitten pose={awake ? 'sit' : 'nap'} coat="ginger" size={64} />}
    </div>
  );
}
