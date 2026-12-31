import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCanonicalLemma,
  QUICK_GAME_MAX_SHARED_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
  type AdminQuickGame,
  type AdminQuickGameMovePayload,
} from '@sanakenno/shared';
import {
  adminGetQuickGames,
  adminMoveQuickGame,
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
  { value: 50, label: '50 pv' },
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
            label: (
              <>
                <strong className="mr-1 font-extrabold">{v.center.toUpperCase()}</strong>{' '}
                <span className="font-normal">{v.word_count} sanaa</span>
              </>
            ),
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

/** Choose the day that gets this game, and what happens to the day's own game. */
function GameMover({
  game,
  range,
  isPending,
  onMove,
  onCancel,
}: {
  game: AdminQuickGame;
  /** The first and last day that the game can go to. */
  range: { first: string; last: string };
  isPending: boolean;
  onMove: (move: AdminQuickGameMovePayload) => void;
  onCancel: () => void;
}): React.JSX.Element {
  const [to, setTo] = useState('');
  const [mode, setMode] = useState<AdminQuickGameMovePayload['mode']>('insert');
  return (
    <form
      className="space-y-3 pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        onMove({ to, mode });
      }}
    >
      <label className="block text-xs font-semibold">
        Uusi päivä
        <input
          type="date"
          required
          value={to}
          min={range.first}
          max={range.last}
          onChange={(event) => setTo(event.target.value)}
          className="mt-1 block rounded-lg border px-2.5 py-1.5 text-base"
          style={{
            backgroundColor: 'var(--color-bg-primary)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-primary)',
          }}
        />
      </label>
      <SegmentedControl
        ariaLabel="Siirtotapa"
        value={mode}
        options={[
          { value: 'insert', label: 'Siirrä väliin' },
          { value: 'swap', label: 'Vaihda paikkaa' },
        ]}
        onChange={setMode}
      />
      <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
        {mode === 'insert'
          ? 'Päivien välissä olevat pelit siirtyvät yhdellä päivällä.'
          : 'Päivien pelit vaihtavat paikkaa, ja muut pysyvät paikoillaan.'}
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!to || to === game.date || isPending}
          className={adminButtonClass('sm')}
          style={adminButtonStyle('primary')}
        >
          Siirrä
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

/** The calendar of Pikakenno. Days after today can be edited, moved or drawn again. */
export function QuickGames({ csrfToken }: { csrfToken: string | null }): React.JSX.Element {
  const queryClient = useQueryClient();
  const [days, setDays] = useState<14 | 30 | 50>(14);
  const [open, setOpen] = useState<{ date: string; form: 'edit' | 'move' } | null>(null);
  const { data, error } = useQuery({
    queryKey: ['admin', 'quick-games', days],
    enabled: Boolean(csrfToken),
    queryFn: () => adminGetQuickGames({ days }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'quick-games'] });
  const redraw = useMutation({
    mutationFn: (date: string) => adminRedrawQuickGame(csrfToken!, date),
    onMutate: (): void => move.reset(),
    onSuccess: refresh,
  });
  const move = useMutation({
    mutationFn: ({ date, ...payload }: AdminQuickGameMovePayload & { date: string }) =>
      adminMoveQuickGame(csrfToken!, date, payload),
    onMutate: (): void => redraw.reset(),
    onSuccess: async () => {
      setOpen(null);
      await refresh();
    },
  });
  const isBusy = redraw.isPending || move.isPending;
  const failed = [redraw, move].find((mutation) => mutation.error !== null);
  const editable = data?.games.filter((game) => game.editable) ?? [];
  /** A button that moves a game by one day. */
  const stepButton = (game: AdminQuickGame, step: -1 | 1) => {
    const target = editable[editable.indexOf(game) + step];
    return (
      <button
        type="button"
        aria-label={step < 0 ? 'Siirrä päivää aiemmaksi' : 'Siirrä päivää myöhemmäksi'}
        disabled={!target || isBusy}
        onClick={() => target && move.mutate({ date: game.date, to: target.date, mode: 'swap' })}
        className={adminButtonClass('sm')}
        style={adminButtonStyle()}
      >
        {step < 0 ? '↑' : '↓'}
      </button>
    );
  };

  return (
    <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <AdminPageHeader
        title="Pikakennon kalenteri"
        subtitle="Kalenteri täyttyy itsestään 50 päivää eteenpäin, ensin valmiiksi valituilla peleillä. Tulevia päiviä voi muuttaa ja järjestellä."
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
                  className="flex gap-3 text-xs tabular-nums"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <strong style={{ color: 'var(--color-text-primary)' }}>
                    {game.words.length} sanaa
                  </strong>
                  <span>{game.max_score} p</span>
                  <span>{game.pangram_count} pg</span>
                </span>
                {game.editable && open?.date !== game.date && (
                  <span className="ml-auto flex flex-wrap gap-2">
                    {stepButton(game, -1)}
                    {stepButton(game, 1)}
                    <button
                      type="button"
                      onClick={() => setOpen({ date: game.date, form: 'move' })}
                      className={adminButtonClass('sm')}
                      style={adminButtonStyle()}
                    >
                      Siirrä
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen({ date: game.date, form: 'edit' })}
                      className={adminButtonClass('sm')}
                      style={adminButtonStyle()}
                    >
                      Muokkaa
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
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
                  className="m-0 mt-2 flex flex-wrap gap-x-4 text-xs font-semibold"
                  style={{ color: 'var(--color-error)' }}
                >
                  {concerns.map((concern) => (
                    <span key={concern}>{concern}</span>
                  ))}
                </p>
              )}
              {open?.date === game.date && open.form === 'move' && (
                <GameMover
                  game={game}
                  range={{ first: editable[0]!.date, last: editable.at(-1)!.date }}
                  isPending={move.isPending}
                  onCancel={() => setOpen(null)}
                  onMove={(payload) => move.mutate({ date: game.date, ...payload })}
                />
              )}
              {open?.date === game.date && open.form === 'edit' && csrfToken && (
                <GameEditor
                  game={game}
                  csrfToken={csrfToken}
                  onCancel={() => setOpen(null)}
                  onSaved={() => {
                    setOpen(null);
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
      {failed?.error && (
        <AdminStatus
          variant="error"
          message={failed.error.message}
          onDismiss={() => failed.reset()}
        />
      )}
    </div>
  );
}
