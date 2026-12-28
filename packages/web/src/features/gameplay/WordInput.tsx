import { colorizeWord } from '@sanakenno/shared';
import { useLayoutEffect, useRef, useState } from 'react';

export interface WordInputProps {
  currentWord: string;
  center: string;
  allLetters: Set<string>;
  shake: boolean;
  allFound: boolean;
  wordCount?: number;
  /** In the field of the word bar: taller, and a long word shrinks to fit. */
  inBar?: boolean;
}

const WORD_FONT_PX = 30;
/** Space on both sides of a letter, and the width of a letter as a share of the font size. */
const LETTER_GAP_PX = 2;
const LETTER_WIDTH_EM = 0.72;

/** In the word bar a word of more than about eight letters shrinks to the width of its field. */
const barFontSize = (letters: number) =>
  `min(${WORD_FONT_PX}px, (100cqw - ${letters * LETTER_GAP_PX}px) / ${letters * LETTER_WIDTH_EM})`;

const COLOR_MAP: Record<string, string> = {
  accent: 'var(--color-game)',
  primary: 'var(--color-text-primary)',
  tertiary: 'var(--color-text-tertiary)',
};

export function WordInput({
  currentWord,
  center,
  allLetters,
  shake,
  allFound,
  wordCount,
  inBar = false,
}: WordInputProps): React.JSX.Element {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (allFound || !viewport || !track) {
      setIsOverflowing(false);
      return;
    }

    const measure = () => {
      setIsOverflowing(track.scrollWidth > viewport.clientWidth + 1);
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(track);
    return () => observer.disconnect();
  }, [currentWord, allFound]);

  if (allFound) {
    return (
      <div
        className={`text-center font-semibold ${inBar ? 'text-sm' : 'text-lg'}`}
        style={{ color: 'var(--color-success)' }}
        aria-live="polite"
        aria-atomic="true"
        data-testid="word-input"
      >
        Kaikki {wordCount} sanaa löydetty!
      </div>
    );
  }

  const height = inBar ? '46px' : '38px';
  const fontSize = inBar && currentWord ? barFontSize(currentWord.length) : `${WORD_FONT_PX}px`;
  const chars = currentWord ? colorizeWord(currentWord, center, allLetters) : null;

  return (
    <div
      ref={viewportRef}
      className={`word-input-viewport flex items-center justify-end overflow-hidden font-semibold leading-none${shake ? ' word-shake' : ''}`}
      style={{
        fontFamily: 'var(--font-game)',
        fontSize,
        fontKerning: 'normal',
        letterSpacing: '0',
        minHeight: height,
        height,
      }}
      aria-live="polite"
      aria-atomic="true"
      data-testid="word-input"
      data-overflow={isOverflowing ? 'true' : undefined}
    >
      <div
        ref={trackRef}
        className="inline-flex min-w-full shrink-0 items-center justify-center whitespace-nowrap px-0.5"
        data-testid="word-input-track"
      >
        {chars ? (
          chars.map((c, i) => (
            <span
              key={`${i}-${c.char}`}
              className="letter-pop"
              style={{
                color: COLOR_MAP[c.color],
                marginInline: '1px',
              }}
            >
              {c.char.toUpperCase()}
            </span>
          ))
        ) : (
          <span className="word-cursor" data-testid="word-cursor" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
