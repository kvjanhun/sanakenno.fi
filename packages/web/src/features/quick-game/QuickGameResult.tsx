import { getCanonicalLemma } from '@sanakenno/shared';
import { DictionaryWord } from '../gameplay/DictionaryWord.js';
import { useQuickGameStore } from './useQuickGameStore.js';

function WordSection({
  title,
  words,
  color,
  customWords,
}: {
  title: string;
  words: string[];
  color: string;
  customWords: string[];
}): React.JSX.Element | null {
  if (words.length === 0) return null;
  return (
    <section className="mb-4" aria-label={title}>
      <h2 className="mb-1 text-sm font-bold">{title}</h2>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-sm">
        {words.map((word) => (
          <li key={word}>
            <DictionaryWord
              word={word}
              hasEntry={!customWords.includes(word)}
              linkClassName="hover:underline"
              style={{ color }}
            >
              {getCanonicalLemma(word)}
            </DictionaryWord>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The score, and the found and missed words of the finished game. */
export function QuickGameResult(): React.JSX.Element | null {
  const { game, found, score, best, isRecord } = useQuickGameStore();
  if (!game) return null;
  const missed = game.words.filter((word) => !found.includes(word));
  return (
    <>
      <div className="py-6 text-center" role="status">
        <p className="m-0 text-lg font-semibold">
          {missed.length === 0 ? 'Kaikki sanat löydetty!' : 'Aika loppui!'}
        </p>
        <p className="m-0 text-5xl font-bold tabular-nums" data-testid="quick-score">
          {score} p
        </p>
        <p className="m-0 mt-1 text-sm">
          {isRecord ? 'Uusi ennätys!' : `Ennätyksesi on ${best} p`}
        </p>
      </div>
      <WordSection
        title={`Löysit ${found.length}/${game.words.length} sanaa`}
        words={[...found].sort((a, b) => a.localeCompare(b, 'fi'))}
        color="var(--color-text-primary)"
        customWords={game.custom_words}
      />
      <WordSection
        title="Jäi löytämättä"
        words={missed}
        color="var(--color-text-tertiary)"
        customWords={game.custom_words}
      />
    </>
  );
}
