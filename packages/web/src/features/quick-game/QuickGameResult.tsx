import { useEffect, useState } from 'react';
import {
  formatClock,
  getCanonicalLemma,
  isPangram,
  QUICK_GAME_MAX_TRIES,
  quickRankForScore,
  type DailyQuickGame,
} from '@sanakenno/shared';
import { BonusWords } from '../bonus-words/BonusWords.js';
import { AnnouncementBanner } from '../gameplay/AnnouncementBanner.js';
import { DictionaryWord } from '../gameplay/DictionaryWord.js';
import { EyeIcon, ShareIcon } from '../gameplay/icons.js';
import { ShareCopied } from '../gameplay/ShareCopied.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { RevealDialog } from '../modals/RevealDialog.js';
import { hasNoTriesLeft, useQuickGameStore } from './useQuickGameStore.js';

function WordSection({
  title,
  words,
  game,
  muted = false,
}: {
  title: string;
  words: string[];
  game: DailyQuickGame;
  muted?: boolean;
}): React.JSX.Element | null {
  if (words.length === 0) return null;
  return (
    <section
      className="rounded-xl p-3"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
      aria-label={title}
    >
      <h2 className="m-0 mb-1.5 text-sm font-bold">{title}</h2>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-sm">
        {words.map((word) => {
          const pangram = isPangram(word, game.letters);
          return (
            <li key={word}>
              <DictionaryWord
                word={word}
                hasEntry={!game.custom_words.includes(word)}
                linkClassName="hover:underline"
                style={{
                  color: pangram
                    ? 'var(--color-on-found-pangram)'
                    : muted
                      ? 'var(--color-text-secondary)'
                      : 'var(--color-text-primary)',
                  fontWeight: pangram ? 700 : 400,
                }}
              >
                {getCanonicalLemma(word)}
              </DictionaryWord>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Figure({
  value,
  label,
  large = false,
}: {
  value: string;
  label: string;
  large?: boolean;
}): React.JSX.Element {
  return (
    <div
      className="flex-1 rounded-xl px-2 py-2.5 text-center"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
    >
      <p className={`m-0 font-bold tabular-nums leading-tight ${large ? 'text-2xl' : 'text-lg'}`}>
        {value}
      </p>
      <p className="m-0 text-xs">{label}</p>
    </div>
  );
}

/** Longer than the pause between two taps of a fast player. */
const TAP_GUARD_MS = 800;

/**
 * Whether the result takes taps. It replaces the letters the moment the time ends, so a tap that
 * was meant for a letter would otherwise start a new try or open sharing.
 */
function useTakesTaps(): boolean {
  const [takesTaps, setTakesTaps] = useState(() => !useQuickGameStore.getState().justFinished);
  useEffect(() => {
    const timer = setTimeout(() => setTakesTaps(true), TAP_GUARD_MS);
    return () => clearTimeout(timer);
  }, []);
  return takesTaps;
}

/**
 * The result of the run on screen, sharing the day, and revealing the answers. The words show only
 * when the day has ended, so that they do not help in the next try.
 */
export function QuickGameResult({
  onNext,
}: {
  /** Opens the new day's game when one has arrived while this result is on screen. */
  onNext?: () => void;
}): React.JSX.Element | null {
  const { game, day, found, score, elapsedMs, isReplay, replayExtraWords, start, share, reveal } =
    useQuickGameStore();
  const shareCopied = useUiStore((s) => s.shareCopied);
  const [asking, setAsking] = useState(false);
  const takesTaps = useTakesTaps();
  if (!game) return null;
  const revealed = day !== null && day.revealed_at !== null;
  const canStart = revealed || !hasNoTriesLeft(day);
  const missed = game.words.filter((word) => !found.includes(word));
  return (
    <div
      className="space-y-2.5 pb-2"
      style={{
        color: 'var(--color-text-primary)',
        pointerEvents: takesTaps ? undefined : 'none',
      }}
      data-testid="quick-result"
    >
      <div className="pt-5 pb-2 text-center" role="status">
        <p className="m-0 text-base font-semibold">
          {isReplay && 'Harjoitus: '}
          {missed.length === 0 ? 'Kaikki sanat löydetty!' : 'Aika loppui!'}
        </p>
        <p
          className="m-0 text-5xl font-bold tabular-nums"
          style={{ fontFamily: 'var(--font-game)' }}
          data-testid="quick-score"
        >
          {score} p.
        </p>
        <p className="m-0 mt-1 text-lg font-bold" style={{ color: 'var(--color-link)' }}>
          {quickRankForScore(score, game.max_score)}
        </p>
      </div>

      {day && (
        <div className="flex gap-2" data-testid="quick-day-figures">
          <Figure
            large
            value={`${Math.min(day.tries, QUICK_GAME_MAX_TRIES)}/${QUICK_GAME_MAX_TRIES}`}
            label="yritystä"
          />
          <Figure large value={`${day.score} p.`} label="päivän paras" />
        </div>
      )}

      <div className="flex gap-2">
        <Figure value={`${found.length}/${game.words.length}`} label="sanaa" />
        <Figure value={formatClock(Math.round(elapsedMs / 1000))} label="peliaika" />
        <Figure value={`${score}/${game.max_score}`} label="pistettä" />
      </div>

      {onNext && (
        <button
          type="button"
          onClick={onNext}
          className="h-11 w-full cursor-pointer rounded-xl border-none font-semibold"
          style={{ backgroundColor: 'var(--color-chip)', color: 'var(--color-text-primary)' }}
        >
          Avaa uusi Pikakenno
        </button>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void share()}
          className="relative flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-none font-semibold"
          style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
        >
          <ShareIcon size={18} strokeWidth={2.2} />
          Jaa päivän tulos
          <ShareCopied show={shareCopied} />
        </button>
        {canStart && (
          <button
            type="button"
            onClick={start}
            className="h-11 flex-1 cursor-pointer rounded-xl border-none font-semibold"
            style={{ backgroundColor: 'var(--color-chip)', color: 'var(--color-text-primary)' }}
          >
            {revealed ? 'Pelaa harjoitukseksi' : 'Yritä uudestaan'}
          </button>
        )}
      </div>
      {!revealed && (
        <button
          type="button"
          onClick={() => setAsking(true)}
          data-testid="quick-reveal"
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-none font-semibold"
          style={{ backgroundColor: 'var(--color-chip)', color: 'var(--color-text-primary)' }}
        >
          <EyeIcon size={18} />
          Paljasta vastaukset
        </button>
      )}
      <RevealDialog
        open={asking}
        onClose={() => setAsking(false)}
        onReveal={() => {
          setAsking(false);
          reveal();
        }}
      >
        Paljastaminen lukitsee päivän tuloksen. Sen jälkeen voit pelata tätä kennoa harjoitukseksi.
      </RevealDialog>

      {/* Over the word lists, so that it hides neither the result nor the buttons */}
      <div className="relative z-10">
        <AnnouncementBanner />
      </div>
      {revealed ? (
        <>
          <WordSection
            title="Löysit"
            words={[...found].sort((a, b) => a.localeCompare(b, 'fi'))}
            game={game}
          />
          <BonusWords
            number={game.number}
            game="pikakenno"
            allLetters={new Set(game.letters)}
            unsaved={isReplay ? replayExtraWords : undefined}
          />
          <WordSection title="Jäi löytämättä" words={missed} game={game} muted />
        </>
      ) : (
        <p className="m-0 px-2 text-center text-sm">
          Näet sanat kolmannen yrityksen jälkeen tai kun paljastat vastaukset.
        </p>
      )}
    </div>
  );
}
