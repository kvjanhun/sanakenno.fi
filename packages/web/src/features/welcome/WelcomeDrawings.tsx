import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { computeHexes, hexPoints } from '../gameplay/key-geometry.js';

const EXAMPLE = [...'KENNO'];

/** When a part of the example moves: from 1 for the first letter to 6 for the reward. */
const atStep = (step: number) => ({ '--step': step }) as CSSProperties;

/** KENNO and its reward. The letters come one at a time, together with their presses below. */
function ExampleWord({
  reward,
  onSpelled,
}: {
  reward: string;
  onSpelled: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-9 items-center justify-center gap-2.5">
      <span className="text-[26px] font-bold tracking-wide">
        <span className="sr-only">{EXAMPLE.join('')}</span>
        <span aria-hidden="true" className="flex">
          {EXAMPLE.map((letter, i) => (
            <span key={i} className="welcome-pop" style={atStep(i + 1)}>
              {letter}
            </span>
          ))}
        </span>
      </span>
      <span
        onAnimationEnd={onSpelled}
        className="welcome-pop rounded-md px-2 py-0.5 text-[15px] font-bold"
        style={{ backgroundColor: 'var(--color-rank-track)', ...atStep(EXAMPLE.length + 1) }}
      >
        {reward}
      </span>
    </div>
  );
}

/** A honeycomb with the letters of KENNO pressed and numbered in order. */
function ExampleComb({ outer }: { outer: readonly string[] }): React.JSX.Element {
  return (
    <svg
      viewBox="18 26 264 248"
      role="img"
      aria-label="Kenno, jossa kirjaimet K, E, N, N ja O on numeroitu painamisjärjestyksessä"
      className="welcome-comb"
    >
      {computeHexes('N', [...outer]).map(({ x, y, letter, isCenter }) => {
        const steps = EXAMPLE.flatMap((l, i) => (l === letter ? [i + 1] : []));
        const cell = (
          <>
            <polygon
              points={hexPoints(x, y, 46)}
              style={{
                fill: isCenter ? 'var(--color-center)' : 'var(--color-hex-lo)',
                stroke: isCenter ? 'var(--color-center)' : 'var(--color-hex-stroke)',
              }}
            />
            <text
              x={x}
              y={y - 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="24"
              fontWeight="600"
              style={{ fill: isCenter ? 'var(--color-on-center)' : 'var(--color-text-primary)' }}
            >
              {letter}
            </text>
          </>
        );
        return (
          <g key={letter}>
            {steps.reduce(
              (pressed, step) => (
                <g className="welcome-press" style={atStep(step)}>
                  {pressed}
                </g>
              ),
              cell,
            )}
            {steps.map((step, i) => {
              const cx = x + (i - (steps.length - 1) / 2) * 27;
              return (
                <g key={step} className="welcome-pop" style={atStep(step)}>
                  <circle
                    cx={cx}
                    cy={y + 26}
                    r="11"
                    style={{ fill: 'var(--color-text-primary)' }}
                  />
                  <text
                    x={cx}
                    y={y + 26}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="13"
                    fontWeight="700"
                    style={{ fill: 'var(--color-bg-primary)' }}
                  >
                    {step}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** How long the whole example stays before it is spelled out again. */
export const EXAMPLE_BREAK_MS = 5_000;

/** KENNO spelled out again and again. With reduced motion no animation ends, so it stays still. */
export function Example({
  outer,
  reward,
}: {
  outer: readonly string[];
  reward: string;
}): React.JSX.Element {
  const [round, setRound] = useState(0);
  const [isSpelled, setSpelled] = useState(false);

  useEffect(() => {
    if (!isSpelled) return;
    const timer = setTimeout(() => {
      setSpelled(false);
      setRound((r) => r + 1);
    }, EXAMPLE_BREAK_MS);
    return () => clearTimeout(timer);
  }, [isSpelled]);

  // A new key starts every animation from the beginning at the same moment
  return (
    <Fragment key={round}>
      <ExampleWord reward={reward} onSpelled={() => setSpelled(true)} />
      <ExampleComb outer={outer} />
    </Fragment>
  );
}

export function LetterCell({ letter }: { letter: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 80 92" width="42" height="48">
      <polygon points={hexPoints(40, 46, 46)} style={{ fill: 'var(--color-center)' }} />
      <text
        x="40"
        y="47"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="33"
        fontWeight="700"
        style={{ fill: 'var(--color-on-center)' }}
      >
        {letter}
      </text>
    </svg>
  );
}

export function HexagonRow({ count }: { count: number }): React.JSX.Element {
  return (
    <svg viewBox={`0 0 ${count * 86} 92`} width={count * 21} height="22">
      {Array.from({ length: count }, (_, i) => (
        <polygon
          key={i}
          points={hexPoints(43 + i * 86, 46, 46)}
          style={{ fill: 'var(--color-mark-open)' }}
        />
      ))}
    </svg>
  );
}

/** A small honeycomb with every cell in the color of pangrams. */
export function PangramComb({ outer }: { outer: 4 | 6 }): React.JSX.Element {
  return (
    <svg viewBox="18 26 264 248" width="58" height="54">
      {computeHexes(
        '',
        Array.from({ length: outer }, () => ''),
      ).map(({ x, y }) => (
        <polygon
          key={`${x},${y}`}
          points={hexPoints(x, y, 46)}
          style={{ fill: 'var(--color-pangram)' }}
        />
      ))}
    </svg>
  );
}
