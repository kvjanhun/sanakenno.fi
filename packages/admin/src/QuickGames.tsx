import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCanonicalLemma,
  QUICK_GAME_MAX_SHARED_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
  type AdminQuickGame,
} from '@sanakenno/shared';
import {
  adminGetQuickGames,
  adminPreviewQuickGame,
  adminRedrawQuickGame,
  adminSaveQuickGame,
} from './api/admin-client.js';
import {
  AdminAlert,
  AdminPageHeader,
  AdminStatus,
  LetterTile,
  SegmentedControl,
  adminButtonClass,
  adminButtonStyle,
} from './AdminPrimitives.js';

const DAY_OPTIONS = [
  { value: 14, label: '14 pv' },
  { value: 30, label: '30 pv' },
] as const;

const dateFormat = new Intl.DateTimeFormat('fi-FI', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  timeZone: 'UTC',
});

const formatDate = (date: string) => dateFormat.format(new Date(`${date}T12:00:00Z`));

/** What the curator should notice about a day. */
function getConcerns(game: AdminQuickGame): string[] {
  const concerns = [];
  if (game.words.length < QUICK_GAME_MIN_WORDS) concerns.push('Vähän sanoja');
  if (game.words.length > QUICK_GAME_MAX_WORDS) concerns.push('Paljon sanoja');
  if (game.pangram_count === 0) concerns.push('Ei pangrammia');
  if (game.shared_letters.length > QUICK_GAME_MAX_SHARED_LETTERS) {
    concerns.push(
      `Päivän Sanakennossa samoja kirjaimia: ${game.shared_letters.join(', ').toUpperCase()}`,
    );
  }
  return concerns;
}

function GameEditor({
  game,
  csrfToken,
  onSaved,
  onCancel,
}: {
  game: AdminQuickGame;
  csrfToken: string;
  onSaved: () => void;
  onCancel: () => void;
}): React.JSX.Element {
  const [letters, setLetters] = useState(game.letters.join(''));
  const [center, setCenter] = useState(game.center);
  const complete = new Set(letters).size === 5 && letters.length === 5;
  const preview = useQuery({
    queryKey: ['admin', 'quick-games', 'preview', letters],
    enabled: complete,
    queryFn: () => adminPreviewQuickGame(letters),
  });
  const save = useMutation({
    mutationFn: (force: boolean) =>
      adminSaveQuickGame(csrfToken, game.date, { letters, center, force }),
    onSuccess: ({ confirm }) => {
      if (confirm === null) onSaved();
    },
  });
  const question = save.data?.confirm ?? null;
  const error = save.error ?? preview.error;

  return (
    <form
      className="space-y-3 pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(question !== null);
      }}
    >
      <label className="block text-xs font-semibold">
        Viisi kirjainta
        <input
          value={letters}
          maxLength={5}
          autoCapitalize="none"
          autoComplete="off"
          onChange={(event) => {
            setLetters(event.target.value.toLowerCase());
            save.reset();
          }}
          className="mt-1 block w-32 rounded-lg border px-2.5 py-1.5 text-base uppercase"
          style={{
            backgroundColor: 'var(--color-bg-primary)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-primary)',
          }}
        />
      </label>
      {complete && preview.data && (
        <SegmentedControl
          ariaLabel="Keskikirjain"
          value={center}
          options={preview.data.variations.map((v) => ({
            value: v.center,
            label: `${v.center.toUpperCase()} · ${v.word_count} sanaa`,
          }))}
          onChange={(value) => {
            setCenter(value);
            save.reset();
          }}
        />
      )}
      {question && <AdminAlert variant="warning">{question}</AdminAlert>}
      {error && <AdminAlert variant="error">{error.message}</AdminAlert>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!complete || !letters.includes(center) || save.isPending}
          className={adminButtonClass('sm')}
          style={adminButtonStyle('primary')}
        >
          {question ? 'Tallenna silti' : 'Tallenna'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={adminButtonClass('sm')}
          style={adminButtonStyle()}
        >
          Peruuta
        </button>
      </div>
    </form>
  );
}

/** The calendar of Pikakenno. Days after today can be edited or drawn again. */
export function QuickGames({ csrfToken }: { csrfToken: string | null }): React.JSX.Element {
  const queryClient = useQueryClient();
  const [days, setDays] = useState<14 | 30>(14);
  const [editing, setEditing] = useState<string | null>(null);
  const { data, error } = useQuery({
    queryKey: ['admin', 'quick-games', days],
    enabled: Boolean(csrfToken),
    queryFn: () => adminGetQuickGames({ days }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'quick-games'] });
  const redraw = useMutation({
    mutationFn: (date: string) => adminRedrawQuickGame(csrfToken!, date),
    onSuccess: refresh,
  });

  return (
    <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <AdminPageHeader
        title="Pikakennon kalenteri"
        subtitle="Kalenteri täyttyy itsestään. Tulevia päiviä voi muuttaa."
        actions={
          <SegmentedControl
            ariaLabel="Päivien määrä"
            value={days}
            options={DAY_OPTIONS}
            onChange={setDays}
          />
        }
      />
      {error && <AdminAlert variant="error">{error.message}</AdminAlert>}
      {data && !data.open && (
        <AdminAlert variant="warning">Pikakenno ei ole vielä auki tässä ympäristössä.</AdminAlert>
      )}
      <ul className="m-0 list-none space-y-2.5 p-0">
        {data?.games.map((game) => {
          const concerns = getConcerns(game);
          return (
            <li
              key={game.date}
              aria-label={`${formatDate(game.date)}, Pikakenno ${game.number}`}
              className="rounded-xl border p-3.5"
              style={{
                borderColor: game.is_today ? 'var(--color-accent)' : 'var(--color-border)',
                backgroundColor: 'var(--color-bg-secondary)',
              }}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="w-28 text-xs font-semibold tabular-nums">
                  {formatDate(game.date)}
                  {game.is_today && ' (tänään)'}
                  <span className="block" style={{ color: 'var(--color-text-secondary)' }}>
                    #{game.number}
                  </span>
                </span>
                <span className="flex gap-1">
                  {game.letters.map((letter) => (
                    <LetterTile
                      key={letter}
                      letter={letter}
                      size="sm"
                      isCenter={letter === game.center}
                    />
                  ))}
                </span>
                <span
                  className="text-xs tabular-nums"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {game.words.length} sanaa · {game.max_score} p · {game.pangram_count} pg
                </span>
                {game.editable && editing !== game.date && (
                  <span className="ml-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(game.date)}
                      className={adminButtonClass('sm')}
                      style={adminButtonStyle()}
                    >
                      Muokkaa
                    </button>
                    <button
                      type="button"
                      disabled={redraw.isPending}
                      onClick={() => redraw.mutate(game.date)}
                      className={adminButtonClass('sm')}
                      style={adminButtonStyle()}
                    >
                      Arvo uusi
                    </button>
                  </span>
                )}
              </div>
              {concerns.length > 0 && (
                <p
                  className="m-0 mt-2 text-xs font-semibold"
                  style={{ color: 'var(--color-error)' }}
                >
                  {concerns.join(' · ')}
                </p>
              )}
              {editing === game.date && csrfToken && (
                <GameEditor
                  game={game}
                  csrfToken={csrfToken}
                  onCancel={() => setEditing(null)}
                  onSaved={() => {
                    setEditing(null);
                    void refresh();
                  }}
                />
              )}
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer">Sanat</summary>
                <p className="m-0 mt-1 leading-relaxed">
                  {game.words.map((word) => getCanonicalLemma(word)).join(', ')}
                </p>
              </details>
            </li>
          );
        })}
      </ul>
      {redraw.error && (
        <AdminStatus
          variant="error"
          message={redraw.error.message}
          onDismiss={() => redraw.reset()}
        />
      )}
    </div>
  );
}
