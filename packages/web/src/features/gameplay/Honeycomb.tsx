import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  DEFAULT_THEME_ID,
  getHoneycombCenterOverlayStops,
  getHoneycombCenterOverlayVariant,
  type ThemeId,
} from '@sanakenno/shared';
import { computeHexes, hexPath, hexPoints } from './key-geometry.js';
import { useUiStore } from './useUiStore.js';

export interface HoneycombProps {
  center: string;
  outerLetters: string[];
  pressedHexIndex: number | null;
  disabled?: boolean;
  themeId?: ThemeId;
  scheme?: 'light' | 'dark';
  onLetterPress: (letter: string) => void;
  onHexDown: (index: number) => void;
  onHexUp: () => void;
}

export function Honeycomb({
  center,
  outerLetters,
  pressedHexIndex,
  disabled = false,
  themeId = DEFAULT_THEME_ID,
  scheme = 'light',
  onLetterPress,
  onHexDown,
  onHexUp,
}: HoneycombProps): React.JSX.Element {
  const hexes = useMemo(() => computeHexes(center, outerLetters), [center, outerLetters]);
  const centerOverlayStops = useMemo(
    () => getHoneycombCenterOverlayStops(getHoneycombCenterOverlayVariant(themeId, scheme)),
    [themeId, scheme],
  );

  const pangramRipple = useUiStore((s) => s.pangramRipple);
  const shuffleCount = useUiStore((s) => s.shuffleCount);
  // A sixth of a turn puts six cells in each other's places. Four come out from the center instead.
  const spins = outerLetters.length === 6;

  const ariaLabel = `Kirjainkenno: kirjaimet ${hexes.map((h) => h.letter.toUpperCase()).join(', ')}, keskuskirjain ${center.toUpperCase()}`;

  const svgRef = useRef<SVGSVGElement>(null);
  const handledByPointerRef = useRef(false);
  const keyFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preventTouch = useCallback((e: TouchEvent) => e.preventDefault(), []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    el.addEventListener('touchstart', preventTouch, { passive: false });
    el.addEventListener('touchmove', preventTouch, { passive: false });
    return () => {
      el.removeEventListener('touchstart', preventTouch);
      el.removeEventListener('touchmove', preventTouch);
      if (keyFlashTimerRef.current !== null) {
        clearTimeout(keyFlashTimerRef.current);
      }
    };
  }, [preventTouch]);

  const handleHexKeyDown = useCallback(
    (index: number, letter: string) => (e: React.KeyboardEvent<SVGGElement>) => {
      if (disabled) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        e.stopPropagation();
        onHexDown(index);
        onLetterPress(letter);
        if (keyFlashTimerRef.current !== null) {
          clearTimeout(keyFlashTimerRef.current);
        }
        keyFlashTimerRef.current = setTimeout(() => {
          onHexUp();
          keyFlashTimerRef.current = null;
        }, 90);
      }
    },
    [disabled, onHexDown, onHexUp, onLetterPress],
  );

  // A mouse click must not move or leave focus, or the next Enter/Space goes to that element
  // instead of submitting the word or shuffling.
  const handleHexMouseDown = useCallback((e: React.MouseEvent<SVGGElement>) => {
    e.preventDefault();
    const focused = document.activeElement;
    if (focused === document.body) return;
    if (focused instanceof HTMLElement || focused instanceof SVGElement) focused.blur();
  }, []);

  // Everything the outer and center cells share; `key` must stay on the element itself.
  const cellProps = (index: number, letter: string) => ({
    'data-testid': `hex-cell-${letter}`,
    role: 'button',
    tabIndex: disabled ? -1 : 0,
    'aria-disabled': disabled || undefined,
    className: 'hex-cell',
    style: {
      cursor: disabled ? 'default' : 'pointer',
    },
    onKeyDown: handleHexKeyDown(index, letter),
    onMouseDown: disabled ? undefined : handleHexMouseDown,
    onPointerDown: disabled
      ? undefined
      : (e: React.PointerEvent<SVGGElement>) => {
          if (e.button !== 0) return;
          handledByPointerRef.current = true;
          (e.target as Element).releasePointerCapture?.(e.pointerId);
          onHexDown(index);
          onLetterPress(letter);
        },
    onClick: disabled
      ? undefined
      : () => {
          if (handledByPointerRef.current) {
            handledByPointerRef.current = false;
            return;
          }
          onHexDown(index);
          onLetterPress(letter);
          onHexUp();
        },
    onPointerUp: disabled ? undefined : onHexUp,
    onPointerLeave: disabled ? undefined : onHexUp,
  });

  return (
    <svg
      ref={svgRef}
      viewBox="18 18 264 264"
      width="264"
      height="264"
      role="group"
      className="honeycomb"
      aria-label={ariaLabel}
      style={{ touchAction: 'none' }}
    >
      <defs>
        <linearGradient id="hex-outer-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--color-hex-hi)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-hex-lo)' }} />
        </linearGradient>
        <linearGradient id="hex-center-overlay" x1="0" y1="0" x2="0" y2="1">
          {centerOverlayStops.map((stop) => (
            <stop
              key={stop.offset}
              offset={stop.offset}
              stopColor={stop.color}
              stopOpacity={stop.opacity}
            />
          ))}
        </linearGradient>
      </defs>
      {/* Outer hexagon cells: rotate around center, or spread from it, during shuffle */}
      <g
        key={shuffleCount}
        data-testid="outer-hex-group"
        className="hex-ring"
        style={{
          transformOrigin: '150px 150px',
          animation:
            shuffleCount > 0
              ? `${spins ? 'hex-shuffle-spin' : 'hex-shuffle-spread'} 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)`
              : 'none',
        }}
      >
        {hexes.map((hex, i) => {
          if (hex.isCenter) return null;
          return (
            <g
              key={i}
              {...cellProps(i, hex.letter)}
              data-hex-center="false"
              aria-label={`Kirjain ${hex.letter.toUpperCase()}`}
            >
              <polygon
                aria-hidden="true"
                points={hexPoints(hex.x, hex.y, 46)}
                style={{
                  fill: 'url(#hex-outer-grad)',
                  stroke: 'var(--color-hex-stroke)',
                  strokeWidth: 'var(--border-width)',
                  transform: pressedHexIndex === i ? 'scale(0.92)' : 'scale(1)',
                  transformOrigin: `${hex.x}px ${hex.y}px`,
                  opacity: pressedHexIndex === i ? 0.78 : 1,
                  animation: pangramRipple ? 'pangram-pulse-outer 0.5s ease-out 0.08s' : 'none',
                  transition: 'transform 0.08s ease, opacity 0.08s ease',
                }}
              />
              <text
                aria-hidden="true"
                x={hex.x}
                y={hex.y}
                textAnchor="middle"
                dominantBaseline="central"
                style={{
                  fill: 'var(--color-text-primary)',
                  fontSize: '24px',
                  fontWeight: 600,
                  fontFamily: 'var(--font-sans)',
                  pointerEvents: 'none',
                  transformOrigin: `${hex.x}px ${hex.y}px`,
                  animation:
                    spins && shuffleCount > 0
                      ? 'letter-counter-spin 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)'
                      : 'none',
                }}
              >
                {hex.letter.toUpperCase()}
              </text>
            </g>
          );
        })}
      </g>

      {/* Center hexagon cell: stationary, never rotates */}
      {hexes.map((hex, i) => {
        if (!hex.isCenter) return null;
        return (
          <g
            key={i}
            {...cellProps(i, hex.letter)}
            data-hex-center="true"
            aria-label={`Keskuskirjain ${hex.letter.toUpperCase()}`}
          >
            <polygon
              aria-hidden="true"
              points={hexPoints(hex.x, hex.y, 46)}
              style={{
                fill: 'var(--color-center)',
                stroke: 'var(--color-center)',
                strokeWidth: 'var(--border-width)',
                transform: pressedHexIndex === i ? 'scale(0.92)' : 'scale(1)',
                transformOrigin: `${hex.x}px ${hex.y}px`,
                opacity: pressedHexIndex === i ? 0.78 : 1,
                animation: pangramRipple ? 'pangram-pulse-center 0.5s ease-out' : 'none',
                transition: 'transform 0.08s ease, opacity 0.08s ease',
              }}
            />
            <path
              aria-hidden="true"
              d={hexPath(hex.x, hex.y, 46)}
              style={{
                fill: 'url(#hex-center-overlay)',
                pointerEvents: 'none',
              }}
            />
            <text
              aria-hidden="true"
              x={hex.x}
              y={hex.y}
              textAnchor="middle"
              dominantBaseline="central"
              style={{
                fill: 'var(--color-on-center)',
                fontSize: '24px',
                fontWeight: 600,
                fontFamily: 'var(--font-sans)',
                pointerEvents: 'none',
              }}
            >
              {hex.letter.toUpperCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
