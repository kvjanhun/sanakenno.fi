import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { compareFinnishAlphabetically, type AdminWordFindsResponse } from '@sanakenno/shared';
import { adminBlockWord, adminGetSlots, adminGetWordFinds } from './api/admin-client.js';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CARD_STYLE,
  ADMIN_INPUT_CLASS,
  ADMIN_INPUT_STYLE,
  ADMIN_NO_SPINNER_CLASS,
  ADMIN_TABLE_HEAD_ROW_CLASS,
  ADMIN_TABLE_HEAD_ROW_STYLE,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_WRAPPER_CLASS,
  AdminAlert,
  AdminStatus,
  LetterTile,
  SegmentedControl,
  adminButtonClass,
  adminButtonStyle,
  useIsDesktop,
} from './AdminPrimitives.js';

interface WordFindsProps {
  csrfToken: string | null;
}

export function WordFinds({ csrfToken }: WordFindsProps): React.JSX.Element {
  const isDesktop = useIsDesktop();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<number | null>(null);
  const [jumpInput, setJumpInput] = useState<string | null>(null);
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<'found' | 'hardest'>('hardest');
  const [blockingWord, setBlockingWord] = useState<string | null>(null);

  const slotsQuery = useQuery({
    queryKey: ['admin', 'slots', csrfToken],
    enabled: Boolean(csrfToken),
    queryFn: () => adminGetSlots(csrfToken!),
  });

  const totalPuzzles = slotsQuery.data?.total_puzzles ?? 0;

  const todayQuery = useQuery({
    queryKey: ['admin', 'today-number', csrfToken],
    enabled: Boolean(csrfToken),
    queryFn: async () => {
      const res = await adminGetSlots(csrfToken!);
      const slots = res.slots as { slot: number; display_number: number }[];
      return {
        today: slots.find((s) => s.slot === res.today_slot)?.display_number ?? null,
        total: res.total_puzzles,
      };
    },
  });

  const today = todayQuery.data?.today ?? null;
  const displayNumber = picked ?? today ?? 1;

  const {
    data,
    isFetching: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['admin', 'word-finds', csrfToken, displayNumber],
    // Wait for today's number so that puzzle 1 is not fetched first.
    enabled: Boolean(csrfToken) && (picked !== null || todayQuery.isFetched),
    queryFn: async () => {
      return (await adminGetWordFinds(csrfToken!, {
        display_number: displayNumber,
      })) as AdminWordFindsResponse;
    },
  });

  const blockMutation = useMutation({
    mutationFn: async (word: string) => {
      setBlockingWord(word);
      setStatusMessage(null);
      setMutationError(null);
      setJumpError(null);
      await adminBlockWord(csrfToken!, word);
      return word;
    },
    onSuccess: async (word) => {
      setStatusMessage(`Sana "${word}" estetty onnistuneesti.`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'word-finds'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'blocked'] });
    },
    onError: (err: unknown) => {
      setMutationError(err instanceof Error ? err.message : 'Sanan esto epäonnistui');
    },
    onSettled: () => {
      setBlockingWord(null);
    },
  });

  const goTo = (target: number | null) => {
    setPicked(target);
    setJumpInput(null);
    setJumpError(null);
  };

  const jumpValue = jumpInput ?? String(displayNumber);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const total = todayQuery.data?.total ?? totalPuzzles;
    const target = Number(jumpValue);
    if (!Number.isInteger(target) || target < 1 || (total > 0 && target > total)) {
      setStatusMessage(null);
      setMutationError(null);
      setJumpError(total > 0 ? `Anna pelinumero 1-${total}` : 'Anna pelinumero');
      return;
    }
    goTo(target);
  };

  const handleBlock = (word: string) => {
    if (!csrfToken) return;
    if (!window.confirm(`Haluatko varmasti estää sanan "${word}" tulevista peleistä?`)) return;
    blockMutation.mutate(word);
  };

  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Sanalöytöjen haku epäonnistui'
        : null;
  const actionMessage = jumpError ?? mutationError ?? statusMessage;

  const sortedWords = useMemo(() => {
    if (!data) return [];
    const list = [...data.words];
    if (sortMode === 'hardest') {
      return list.sort((a, b) => {
        if (a.find_count !== b.find_count) return a.find_count - b.find_count;
        return compareFinnishAlphabetically(a.word, b.word);
      });
    }
    return list.sort((a, b) => {
      if (a.find_count !== b.find_count) return b.find_count - a.find_count;
      return compareFinnishAlphabetically(a.word, b.word);
    });
  }, [data, sortMode]);

  const atLastPuzzle = totalPuzzles > 0 && displayNumber >= totalPuzzles;

  return (
    <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-base tracking-tight">Pelin löydetyt sanat</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
            Tarkastele ratkaistuja sanoja ja tunnista liian vaikeat tai virheelliset sanat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <button
            type="button"
            disabled={displayNumber <= 1 || loading}
            onClick={() => goTo(Math.max(1, displayNumber - 1))}
            className={adminButtonClass('sm')}
            style={adminButtonStyle('secondary', 'secondary')}
          >
            ← Edellinen peli
          </button>
          <span className="font-bold text-xs px-2 tabular-nums">Peli #{displayNumber}</span>
          <button
            type="button"
            disabled={loading || atLastPuzzle}
            onClick={() =>
              goTo(totalPuzzles > 0 ? Math.min(totalPuzzles, displayNumber + 1) : displayNumber + 1)
            }
            className={adminButtonClass('sm')}
            style={adminButtonStyle('secondary', 'secondary')}
          >
            Seuraava peli →
          </button>
          <button
            type="button"
            disabled={today === null || displayNumber === today}
            onClick={() => goTo(null)}
            className={adminButtonClass('sm')}
            style={adminButtonStyle('secondary', 'secondary')}
          >
            Tänään
          </button>
          <form onSubmit={handleJump} noValidate className="flex items-center gap-1.5 text-xs">
            <label htmlFor="finds-jump-input" style={{ color: 'var(--color-text-secondary)' }}>
              Siirry:
            </label>
            <input
              id="finds-jump-input"
              aria-label="Siirry pelinumeroon"
              type="number"
              min={1}
              value={jumpValue}
              onChange={(e) => setJumpInput(e.target.value)}
              className={`w-20 px-2 text-center tabular-nums py-1 ${ADMIN_INPUT_CLASS} ${ADMIN_NO_SPINNER_CLASS}`}
              style={ADMIN_INPUT_STYLE}
            />
            <button
              type="submit"
              className={adminButtonClass('sm')}
              style={adminButtonStyle('secondary', 'secondary')}
            >
              Siirry
            </button>
          </form>
        </div>
      </div>

      {error && <AdminAlert variant="error">{error}</AdminAlert>}

      {!data && !error && (
        <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          Ladataan löydettyjä sanoja...
        </p>
      )}

      {data && (
        <div className="space-y-4">
          <div
            className={`${ADMIN_CARD_CLASS} flex flex-wrap items-center justify-between gap-4`}
            style={ADMIN_CARD_STYLE}
          >
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div className="flex items-center gap-1">
                {Array.from(data.letters.replaceAll(',', '')).map((ch) => (
                  <LetterTile
                    key={ch}
                    letter={ch}
                    size="sm"
                    isCenter={ch.toLowerCase() === data.center.toLowerCase()}
                  />
                ))}
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)' }}>Löydetty: </span>
                <span className="font-bold">
                  {data.recorded_words} / {data.total_words} sanaa
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)' }}>Löytöjä yht: </span>
                <span className="font-bold">{data.total_finds}</span>
              </div>
            </div>

            <SegmentedControl
              ariaLabel="Sanojen järjestys"
              value={sortMode}
              onChange={setSortMode}
              options={[
                { value: 'hardest', label: 'Vaikeimmat ensin' },
                { value: 'found', label: 'Löydetyt ensin' },
              ]}
            />
          </div>

          {!isDesktop ? (
            <div className="space-y-2 tabular-nums">
              {sortedWords.map((item) => (
                <div
                  key={item.word}
                  className="p-3 rounded-xl border flex items-center justify-between gap-3"
                  style={ADMIN_CARD_STYLE}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{item.word}</div>
                    <div className="text-xs mt-0.5 flex items-center gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {item.word.length} kirjainta
                      </span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>·</span>
                      <span
                        className="font-bold"
                        style={{
                          color:
                            item.find_count === 0
                              ? 'var(--color-error)'
                              : 'var(--color-text-primary)',
                        }}
                      >
                        {item.find_count === 0
                          ? '0 (Ei löydetty)'
                          : `${item.find_count} ${item.find_count === 1 ? 'löytö' : 'löytöä'}`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBlock(item.word)}
                    disabled={blockingWord === item.word}
                    className={`${adminButtonClass('sm')} shrink-0`}
                    style={adminButtonStyle('danger')}
                  >
                    Estä sana
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className={ADMIN_TABLE_WRAPPER_CLASS} style={ADMIN_CARD_STYLE}>
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className={ADMIN_TABLE_HEAD_ROW_CLASS} style={ADMIN_TABLE_HEAD_ROW_STYLE}>
                    <th className="p-3">Sana</th>
                    <th className="p-3">Pituus</th>
                    <th className="p-3 text-right">Löytökertoja</th>
                    <th className="p-3 text-right">Toiminto</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedWords.map((item) => (
                    <tr
                      key={item.word}
                      className={ADMIN_TABLE_ROW_CLASS}
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <td className="p-3 font-semibold">{item.word}</td>
                      <td className="p-3" style={{ color: 'var(--color-text-secondary)' }}>
                        {item.word.length} kirjainta
                      </td>
                      <td
                        className="p-3 text-right font-bold"
                        style={{
                          color:
                            item.find_count === 0
                              ? 'var(--color-error)'
                              : 'var(--color-text-primary)',
                        }}
                      >
                        {item.find_count === 0 ? '0 (Ei löydetty)' : item.find_count}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleBlock(item.word)}
                          disabled={blockingWord === item.word}
                          className={adminButtonClass('sm')}
                          style={adminButtonStyle('danger')}
                        >
                          Estä sana
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {actionMessage && (
        <AdminStatus
          variant={jumpError ? 'warning' : mutationError ? 'error' : 'success'}
          message={actionMessage}
          onDismiss={() => {
            setStatusMessage(null);
            setMutationError(null);
            setJumpError(null);
          }}
        />
      )}
    </div>
  );
}
