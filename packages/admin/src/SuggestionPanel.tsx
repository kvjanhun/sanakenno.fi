import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isPangram, type AdminSuggestionResponse } from '@sanakenno/shared';
import {
  adminDeleteSuggestionRejection,
  adminGetSuggestion,
  adminRejectSuggestion,
} from './api/admin-client.js';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CARD_STYLE,
  AdminAlert,
  AdminStatus,
  adminButtonClass,
  adminButtonStyle,
  type AdminAlertVariant,
} from './AdminPrimitives.js';
import { AdminWordListPanel } from './AdminWordListPanel.js';
import { usePuzzleEditorQueries } from './usePuzzleEditorQueries.js';
import { declinedKeys, useSuggestionStore } from './useSuggestionStore.js';
import { useWordBlocking } from './useWordBlocking.js';
import { VariationsGrid } from './VariationsGrid.js';

interface SuggestionPanelProps {
  csrfToken: string | null;
  onOpenSlot: (slot: number) => void;
}

interface Notice {
  variant: AdminAlertVariant;
  message: string;
  action?: { label: string; run: () => void };
}

const errorNotice = (err: unknown, fallback: string): Notice => ({
  variant: 'error',
  message: err instanceof Error ? err.message : fallback,
});

const actionClass = `${adminButtonClass('md')} min-h-11 flex-auto sm:flex-none`;

export function SuggestionPanel({
  csrfToken,
  onOpenSlot,
}: SuggestionPanelProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const items = useSuggestionStore((s) => s.items);
  const index = useSuggestionStore((s) => s.index);
  const { append, goTo, selectCenter, removeAdded, removeRejected, restore } =
    useSuggestionStore.getState();
  const current = items[index] ?? null;
  const suggestion = current?.suggestion ?? null;
  const center = current?.center ?? '';
  const letters = suggestion?.letters.join(',') ?? '';
  const gameKey = `${letters}:${center}`;

  const [busy, setBusy] = useState(false);
  // Apart from the notice, so that a failed load keeps "Kumoa" of the rejection before it
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [forceKey, setForceKey] = useState<string | null>(null);
  const forceRequired = forceKey === gameKey;

  const { previewQuery, saveMutation } = usePuzzleEditorQueries(
    csrfToken,
    null,
    suggestion ? { letters, center } : null,
  );

  const wordBlocking = useWordBlocking(csrfToken, gameKey);

  const loadNext = useCallback(async () => {
    if (!csrfToken) return;
    setBusy(true);
    setLoadError(null);
    try {
      const declined = declinedKeys(useSuggestionStore.getState());
      append((await adminGetSuggestion(csrfToken, { declined })) as AdminSuggestionResponse);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Ehdotuksen haku epäonnistui');
    } finally {
      setBusy(false);
    }
  }, [csrfToken, append]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current || !csrfToken) return;
    started.current = true;
    const session = useSuggestionStore.getState();
    if (!session.items[session.index]) void loadNext();
  }, [csrfToken, loadNext]);

  // On a phone the word list may have been scrolled into view, so a new suggestion starts at its top.
  const topRef = useRef<HTMLDivElement>(null);
  const shownLetters = useRef(letters);
  useEffect(() => {
    if (!letters || letters === shownLetters.current) return;
    shownLetters.current = letters;
    topRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [letters]);

  const showNext = async () => {
    const session = useSuggestionStore.getState();
    if (!session.items[session.index]) await loadNext();
  };

  const handleSkip = async () => {
    setNotice(null);
    setLoadError(null);
    if (index < items.length - 1) goTo(index + 1);
    else await loadNext();
  };

  const handlePrevious = () => {
    setNotice(null);
    setLoadError(null);
    goTo(index - 1);
  };

  const handleAdd = async () => {
    if (!csrfToken || !current) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await saveMutation.mutateAsync(
        forceRequired ? { letters, center, force: true } : { letters, center },
      );
      removeAdded(current);
      setNotice({
        variant: 'success',
        message: `Lisätty peliksi ${res.display_number} (keskus ${center.toUpperCase()}).`,
        action: { label: 'Avaa editorissa', run: () => onOpenSlot(res.slot) },
      });
      await showNext();
    } catch (err: unknown) {
      if ((err as { requires_force?: boolean }).requires_force) setForceKey(gameKey);
      setNotice(errorNotice(err, 'Pelin lisäys epäonnistui'));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoReject = async (id: number, undo: () => void) => {
    setBusy(true);
    try {
      await adminDeleteSuggestionRejection(csrfToken!, id);
      undo();
      setNotice(null);
      setLoadError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'suggestion-rejections'] });
    } catch (err: unknown) {
      setNotice({
        ...errorNotice(err, 'Hylkäyksen kumoaminen epäonnistui'),
        action: { label: 'Kumoa', run: () => void handleUndoReject(id, undo) },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (rejectedCenter: string) => {
    if (!csrfToken || !current) return;
    setBusy(true);
    setNotice(null);
    try {
      const { items, index, rejectedKeys } = useSuggestionStore.getState();
      const { id } = await adminRejectSuggestion(
        csrfToken,
        current.suggestion.letters,
        rejectedCenter,
      );
      removeRejected(current, rejectedCenter);
      const name = current.suggestion.letters.join('').toUpperCase();
      setNotice({
        variant: 'success',
        message:
          rejectedCenter === '*'
            ? `Hylätty: ${name}.`
            : `Hylätty: ${name}, keskus ${rejectedCenter.toUpperCase()}.`,
        action: {
          label: 'Kumoa',
          run: () => void handleUndoReject(id, () => restore({ items, index, rejectedKeys })),
        },
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'suggestion-rejections'] });
      await showNext();
    } catch (err: unknown) {
      setNotice(errorNotice(err, 'Ehdotuksen hylkäys epäonnistui'));
    } finally {
      setBusy(false);
    }
  };

  const preview = previewQuery.data;
  const { blockedWords } = wordBlocking;
  const listedWords = preview
    ? [...new Set([...preview.words, ...wordBlocking.touchedWords])]
    : wordBlocking.touchedWords;
  const letterSet = new Set(suggestion?.letters);
  const pangrams =
    preview && listedWords.filter((word) => !blockedWords.has(word) && isPangram(word, letterSet));
  const shownPangrams = pangrams ?? suggestion?.pangrams ?? [];
  // The grade was given to the pangrams of the suggestion, so blocking one of them outdates it.
  const gradeIsCurrent = !pangrams || pangrams.length === suggestion?.pangram_count;
  const variations =
    preview?.variations ??
    suggestion?.variations.map(({ pangrams: pangram_count, ...v }) => ({ ...v, pangram_count })) ??
    [];

  return (
    <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <div ref={topRef} className="scroll-mt-60 sm:scroll-mt-44" />
      {previewQuery.error && (
        <AdminAlert variant="error" role="alert">
          {previewQuery.error.message}
        </AdminAlert>
      )}

      {!suggestion && (
        <div
          className={`${ADMIN_CARD_CLASS} text-center`}
          style={{ ...ADMIN_CARD_STYLE, color: 'var(--color-text-secondary)' }}
        >
          {busy ? (
            'Haetaan ehdotusta...'
          ) : (
            <button
              type="button"
              onClick={() => void loadNext()}
              className={actionClass}
              style={adminButtonStyle('primary')}
            >
              Hae ehdotus
            </button>
          )}
        </div>
      )}

      {suggestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          <div
            className={`lg:col-span-7 min-w-0 ${ADMIN_CARD_CLASS} max-sm:p-4 space-y-4`}
            style={ADMIN_CARD_STYLE}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-bold tracking-tight">Valitse keskuskirjain</h2>
              {gradeIsCurrent && (
                <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  {suggestion.quality_label}
                </span>
              )}
            </div>

            <VariationsGrid
              variations={variations}
              activeCenter={center}
              suggestedCenter={suggestion.center}
              onSelect={(next) => {
                if (busy) return;
                setNotice(null);
                selectCenter(next);
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Pangrammit
                </div>
                <div className="font-bold break-words" style={{ color: 'var(--color-accent)' }}>
                  {shownPangrams.join(', ') || '–'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleReject(center)}
                disabled={busy}
                className={`${adminButtonClass('sm')} max-sm:min-h-9`}
                style={adminButtonStyle('danger')}
              >
                Hylkää vain keskus {center.toUpperCase()}
              </button>
            </div>

            {suggestion.reasons.length > 0 && (
              <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                <div className="font-semibold">
                  Miksi ehdotus on keskus {suggestion.center.toUpperCase()}
                </div>
                <ul className="list-disc list-inside mt-1 space-y-0.5">
                  {suggestion.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 min-w-0">
            <AdminWordListPanel
              words={listedWords}
              blockedWords={blockedWords}
              letters={letters}
              maxScore={preview?.max_score}
              loading={previewQuery.isLoading}
              onBlock={wordBlocking.block}
              onUnblock={wordBlocking.unblock}
            />
          </div>
        </div>
      )}

      <div
        className="sticky bottom-0 z-20 -mx-4 sm:mx-0 px-4 py-3 space-y-2 border-t"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        {wordBlocking.status && (
          <div className="absolute inset-x-4 bottom-full mb-2">
            <AdminStatus {...wordBlocking.status} onDismiss={wordBlocking.dismissStatus} />
          </div>
        )}
        {loadError && (
          <AdminAlert variant="error" role="alert">
            {loadError}
          </AdminAlert>
        )}
        {notice &&
          (notice.action ? (
            <div className="flex items-stretch gap-1">
              <div className="flex-1 min-w-0 grid">
                <AdminAlert variant={notice.variant} role="alert">
                  {notice.message}
                </AdminAlert>
              </div>
              <button
                type="button"
                onClick={notice.action.run}
                disabled={busy}
                className={`${adminButtonClass('sm')} shrink-0`}
                style={adminButtonStyle('secondary', 'secondary')}
              >
                {notice.action.label}
              </button>
            </div>
          ) : (
            <AdminStatus
              variant={notice.variant}
              message={notice.message}
              onDismiss={() => setNotice(null)}
            />
          ))}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePrevious}
            disabled={busy || index === 0}
            className={actionClass}
            style={adminButtonStyle('secondary', 'secondary')}
          >
            Edellinen
          </button>
          <button
            type="button"
            onClick={() => void handleSkip()}
            disabled={busy || !suggestion}
            className={actionClass}
            style={adminButtonStyle('secondary', 'secondary')}
          >
            Ohita
          </button>
          <button
            type="button"
            onClick={() => void handleReject('*')}
            disabled={busy || !suggestion}
            className={actionClass}
            style={adminButtonStyle('danger')}
          >
            Hylkää
          </button>
          <button
            type="button"
            onClick={() => void handleAdd()}
            disabled={busy || !suggestion}
            className={`${actionClass} sm:ml-auto`}
            style={adminButtonStyle('primary')}
          >
            {forceRequired ? 'Lisää silti' : 'Lisää peli'}
          </button>
        </div>
      </div>
    </div>
  );
}
