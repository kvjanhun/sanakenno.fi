import { computeHexes, hexPoints } from '../gameplay/key-geometry.js';

const EXAMPLE = [...'KENNO'];

/** A honeycomb with the letters of KENNO numbered in the order they are pressed. */
export function ExampleComb({ outer }: { outer: readonly string[] }): React.JSX.Element {
  return (
    <svg
      viewBox="18 26 264 248"
      role="img"
      aria-label="Kenno, jossa kirjaimet K, E, N, N ja O on numeroitu painamisjärjestyksessä"
      className="welcome-comb"
    >
      {computeHexes('N', [...outer]).map(({ x, y, letter, isCenter }) => {
        const steps = EXAMPLE.flatMap((l, i) => (l === letter ? [i + 1] : []));
        return (
          <g key={letter}>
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
            {steps.map((step, i) => {
              const cx = x + (i - (steps.length - 1) / 2) * 27;
              return (
                <g key={step}>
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
