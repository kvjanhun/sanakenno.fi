import { useEffect, useState } from 'react';
import {
  getCanonicalLemma,
  isPangram,
  quickRankForScore,
  type DailyQuickGame,
} from '@sanakenno/shared';
import { useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
import { DictionaryWord } from '../gameplay/DictionaryWord.js';
import { EyeIcon, ShareIcon, SparklesIcon } from '../gameplay/icons.js';
import { ShareCopied } from '../gameplay/ShareCopied.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { RevealDialog } from '../modals/RevealDialog.js';
import { SideBySide } from '../modals/SideBySide.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { NotificationSpace, TOP_CLASS } from './NotificationSpace.js';
import { DaySummary, RunSummary } from './QuickResultSummary.js';
import { hasNoTriesLeft, useQuickGameStore } from './useQuickGameStore.js';

function WordSection({
  title,
  words,
  game,
  muted = false,
  extraWords = [],
  extraTotal = 0,
  extraUnsaved = false,
}: {
  title: string;
  words: string[];
  game: DailyQuickGame;
  muted?: boolean;
  extraWords?: string[];
  extraTotal?: number;
  extraUnsaved?: boolean;
}): React.JSX.Element | null {
  const extraSet = new Set(extraWords);
  const merged =
    extraWords.length > 0
      ? [...words, ...extraWords].sort((a, b) => a.localeCompare(b, 'fi'))
      : words;
  if (merged.length === 0 && extraTotal === 0) return null;
  return (
    <section
      className="rounded-xl p-3"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
      aria-label={title}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 flex-wrap">
        <h2 className="m-0 text-sm font-bold">{title}</h2>
        {extraTotal > 0 && (
          <span
            data-testid="quick-result-extra-count"
            className="inline-flex items-center gap-1 text-xs font-medium tabular-nums"
            style={{
              color: extraWords.length >= extraTotal ? 'var(--color-success)' : 'var(--color-link)',
            }}
          >
            <ColorIcon line={SparklesIcon} flat="sparkles" size={12} colorSize={15} />
            Lisäsanat {extraWords.length}/{extraTotal}
          </span>
        )}
      </div>
      {merged.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-sm">
          {merged.map((word) => {
            const isExtra = extraSet.has(word);
            const pangram = !isExtra && isPangram(word, game.letters);
            return (
              <li key={word} data-bonus={isExtra ? 'true' : undefined}>
                <DictionaryWord
                  word={word}
                  hasEntry={!isExtra && !game.custom_words.includes(word)}
                  linkClassName="hover:underline"
                  style={{
                    color: isExtra
                      ? 'var(--color-link)'
                      : pangram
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
      )}
      {extraUnsaved && extraWords.length > 0 && (
        <p className="m-0 mt-1.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
          Harjoitus, ei tallenneta
        </p>
      )}
    </section>
  );
}

const PRIMARY = { backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' };
const SECONDARY = {
  backgroundColor: 'var(--color-chip)',
  color: 'var(--color-text-primary)',
  boxShadow: 'inset 0 0 0 var(--border-width) var(--color-outline)',
};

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
  const {
    game,
    day,
    found,
    score,
    elapsedMs,
    remainingSeconds,
    isReplay,
    replayExtraWords,
    start,
    share,
    reveal,
  } = useQuickGameStore();
  const bonusPuzzle = useBonusWordsStore((s) => s.puzzle);
  const bonusHashes = useBonusWordsStore((s) => s.hashes);
  const bonusFound = useBonusWordsStore((s) => s.found);
  const shareCopied = useUiStore((s) => s.shareCopied);
  const [asking, setAsking] = useState(false);
  const takesTaps = useTakesTaps();
  if (!game) return null;
  const revealed = day !== null && day.revealed_at !== null;
  const bonusActive =
    bonusPuzzle?.game === 'pikakenno' && bonusPuzzle.number === game.number && bonusHashes.size > 0;
  const extraWords = bonusActive ? (isReplay ? replayExtraWords : bonusFound) : [];
  const extraTotal = bonusActive ? bonusHashes.size : 0;
  const canStart = revealed || !hasNoTriesLeft(day);
  /** The next try is then the main action, and otherwise sharing is. */
  const triesLeft = canStart && !revealed;
  const missed = game.words.filter((word) => !found.includes(word));
  return (
    <div
      className="pb-2"
      style={{
        color: 'var(--color-text-primary)',
        pointerEvents: takesTaps ? undefined : 'none',
      }}
      data-testid="quick-result"
    >
      <SideBySide
        gap="gap-2.5"
        first={
          <>
            <div>
              <div
                className={`flex flex-col items-center justify-center ${TOP_CLASS}`}
                role="status"
              >
                <p className="m-0 text-sm font-semibold leading-tight">
                  {isReplay && 'Harjoitus: '}
                  {missed.length === 0
                    ? 'Kaikki sanat löydetty!'
                    : remainingSeconds > 0
                      ? 'Peli päättyi!'
                      : 'Aika loppui!'}
                </p>
                <p
                  className="m-0 text-[40px] leading-none font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-game)' }}
                  data-testid="quick-score"
                >
                  {score} p.
                </p>
                <p className="sr-only">{quickRankForScore(score, game.max_score)}</p>
              </div>

              <NotificationSpace />
            </div>
            <RunSummary game={game} found={found} score={score} elapsedMs={elapsedMs} />
          </>
        }
        second={
          <>
            {day && <DaySummary day={day} />}

            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="h-11 w-full cursor-pointer rounded-xl border-none font-semibold"
                style={SECONDARY}
              >
                Avaa uusi Pikakenno
              </button>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void share()}
                className="relative flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-none font-semibold whitespace-nowrap phone-side:text-sm max-[374px]:gap-1.5 max-[374px]:text-[13px]"
                style={triesLeft ? SECONDARY : PRIMARY}
              >
                <ShareIcon size={18} strokeWidth={2.2} />
                Jaa päivän tulos
                <ShareCopied show={shareCopied} />
              </button>
              {canStart && (
                <button
                  type="button"
                  onClick={start}
                  className="h-11 flex-1 cursor-pointer rounded-xl border-none font-semibold whitespace-nowrap phone-side:text-sm max-[374px]:text-[13px]"
                  style={triesLeft ? PRIMARY : SECONDARY}
                >
                  {revealed ? 'Pelaa harjoitukseksi' : 'Yritä uudestaan'}
                </button>
              )}
            </div>
            <RevealDialog
              open={asking}
              onClose={() => setAsking(false)}
              onReveal={() => {
                setAsking(false);
                reveal();
              }}
            >
              Paljastaminen lukitsee päivän tuloksen. Sen jälkeen voit pelata tätä kennoa
              harjoitukseksi.
            </RevealDialog>

            {!revealed && (
              <div className="pt-1 text-center">
                <p className="m-0 px-2 text-sm text-balance">
                  Näet sanat kolmannen yrityksen jälkeen tai kun paljastat vastaukset.
                </p>
                <button
                  type="button"
                  onClick={() => setAsking(true)}
                  data-testid="quick-reveal"
                  className="mx-auto flex h-11 cursor-pointer items-center justify-center gap-2 border-none bg-transparent px-4 text-sm font-semibold"
                  style={{ color: 'var(--color-link)' }}
                >
                  <EyeIcon size={18} />
                  Paljasta vastaukset
                </button>
              </div>
            )}
            {revealed && (
              <>
                <WordSection
                  title="Löysit"
                  words={[...found].sort((a, b) => a.localeCompare(b, 'fi'))}
                  game={game}
                  extraWords={extraWords}
                  extraTotal={extraTotal}
                  extraUnsaved={isReplay}
                />
                <WordSection title="Jäi löytämättä" words={missed} game={game} muted />
              </>
            )}
          </>
        }
      />
    </div>
  );
}
