import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AdminStatus, revealElement } from './AdminPrimitives.js';
import { AdminWordListPanel } from './AdminWordListPanel.js';
import { PuzzleSlotControls } from './PuzzleSlotControls.js';
import { SuggestionPanel } from './SuggestionPanel.js';
import { useFormReveal } from './useFormReveal.js';
import { useAdminStore } from './useAdminStore.js';
import {
  usePuzzleEditorQueries,
  type PreviewTargetParams,
  type PuzzleTargetParams,
} from './usePuzzleEditorQueries.js';

interface PuzzleEditorProps {
  initialSlot?: number | null;
  prefillLetters?: string | null;
  onPrefillConsumed?: () => void;
}

export function PuzzleEditor({
  initialSlot = null,
  prefillLetters,
  onPrefillConsumed,
}: PuzzleEditorProps = {}): React.JSX.Element {
  const csrfToken = useAdminStore((s) => s.csrfToken);

  const [selectedTarget, setSelectedTarget] = useState<PuzzleTargetParams | null>(
    initialSlot === null ? null : { slot: initialSlot },
  );
  const [clearedSelection, setClearedSelection] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewTargetParams | null>(null);
  const [draft, setDraft] = useState<{
    slot: number;
    letters: string;
    center: string;
  } | null>(null);

  const [jumpInput, setJumpInput] = useState<{ slot: number | null; value: string } | null>(null);
  const [swapTarget, setSwapTarget] = useState('');
  const [newLetters, setNewLetters] = useState('');
  const [newCenter, setNewCenter] = useState('');
  const [newSlot, setNewSlot] = useState<number | ''>('');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<'success' | 'error' | 'warning' | null>(null);
  const [currentForceRequired, setCurrentForceRequired] = useState(false);
  const [formForceRequired, setFormForceRequired] = useState(false);

  const {
    slotsQuery,
    puzzleQuery,
    previewQuery,
    saveMutation,
    deleteMutation,
    swapMutation,
    blockWordMutation,
    saving,
  } = usePuzzleEditorQueries(csrfToken, selectedTarget, previewTarget);

  const { revealForm, cancelFormReveal } = useFormReveal(puzzleQuery.data);

  const activeSlots = slotsQuery.data?.slots ?? [];
  const todaySlot = slotsQuery.data?.todaySlot ?? null;

  useEffect(() => {
    if (!slotsQuery.data || clearedSelection) return;
    if (selectedTarget === null && slotsQuery.data.slots.length > 0) {
      const initialSlot = slotsQuery.data.todaySlot ?? slotsQuery.data.slots[0]!;
      setSelectedTarget({ slot: initialSlot });
    }
  }, [slotsQuery.data, selectedTarget, clearedSelection]);

  useEffect(() => {
    if (!prefillLetters) return;
    setNewLetters(prefillLetters);
    setNewCenter('');
    setNewSlot('');
    setFormForceRequired(false);
    revealForm();
    onPrefillConsumed?.();
  }, [prefillLetters, onPrefillConsumed, revealForm]);

  const loaded = selectedTarget !== null ? (puzzleQuery.data ?? null) : null;
  const currentSlot = loaded?.slot ?? null;
  const currentDisplayNumber = loaded?.display_number ?? null;
  const prevSlot = loaded?.prev_slot ?? null;
  const nextSlot = loaded?.next_slot ?? null;
  const totalPuzzles = loaded?.total_puzzles ?? slotsQuery.data?.totalPuzzles ?? 0;
  const savedLetters = loaded ? loaded.letters.join(',') : '';
  const savedCenter = loaded?.center ?? '';
  const activeDraft = draft && currentSlot !== null && draft.slot === currentSlot ? draft : null;
  const activeLetters = activeDraft?.letters ?? savedLetters;
  const activeCenter = activeDraft?.center ?? savedCenter;
  const variations = loaded?.variations ?? [];
  const isActive = loaded?.is_active ?? true;
  const isFrozen = Boolean(loaded?.is_frozen);
  const frozenAt = loaded?.frozen_at ?? null;
  const isDirty =
    loaded !== null && (activeLetters !== savedLetters || activeCenter !== savedCenter);

  const jumpTarget =
    jumpInput && jumpInput.slot === currentSlot
      ? jumpInput.value
      : currentDisplayNumber !== null
        ? String(currentDisplayNumber)
        : '';

  const savedWords = loaded?.saved_words ?? [];
  const savedMaxScore = loaded?.saved_max_score;

  const isDraftPreview =
    previewTarget?.letters === activeDraft?.letters &&
    previewTarget?.center === activeDraft?.center;
  const usingLivePreview = previewTarget !== null;
  const words = usingLivePreview ? (previewQuery.data?.words ?? []) : savedWords;
  const displayedMaxScore = usingLivePreview ? previewQuery.data?.max_score : savedMaxScore;
  const wordsLetters = previewTarget?.letters || activeLetters || newLetters;
  const wordsLoading = usingLivePreview ? previewQuery.isFetching : false;
  const loading = puzzleQuery.isFetching;

  const queryError =
    puzzleQuery.error ?? (usingLivePreview ? previewQuery.error : null) ?? slotsQuery.error;
  const queryErrorMessage = queryError
    ? queryError instanceof Error
      ? queryError.message
      : 'Pelin lataus epäonnistui'
    : null;
  // A load error replaces an old success message; errors and warnings keep priority.
  const showQueryError = queryErrorMessage !== null && (!statusMessage || statusType === 'success');
  const alertMessage = showQueryError ? queryErrorMessage : statusMessage;
  const alertVariant = showQueryError ? 'error' : (statusType ?? 'success');

  const selectPuzzleTarget = (next: PuzzleTargetParams | null) => {
    cancelFormReveal();
    setClearedSelection(next === null);
    setSelectedTarget(next);
    setDraft(null);
    setPreviewTarget(null);
    setCurrentForceRequired(false);
    setJumpInput(null);
  };

  const showPuzzleWords = () =>
    setPreviewTarget(
      activeDraft ? { letters: activeDraft.letters, center: activeDraft.center } : null,
    );

  const handleCenterSelect = (center: string) => {
    if (currentSlot === null) return;
    setCurrentForceRequired(false);
    if (center === savedCenter && activeLetters === savedLetters) {
      setDraft(null);
      setPreviewTarget(null);
      return;
    }
    setDraft({ slot: currentSlot, letters: activeLetters, center });
    setPreviewTarget({
      letters: activeLetters,
      center,
    });
  };

  const handleRestore = () => {
    setDraft(null);
    setPreviewTarget(null);
    setCurrentForceRequired(false);
  };

  const handleSaveCurrent = async (force = false) => {
    if (!csrfToken || currentSlot === null || isFrozen) return;
    setStatusMessage(null);
    try {
      await saveMutation.mutateAsync({
        slot: currentSlot,
        letters: activeLetters,
        center: activeCenter,
        force,
      });
      setStatusMessage('Peli tallennettu onnistuneesti!');
      setStatusType('success');
      selectPuzzleTarget({ slot: currentSlot });
    } catch (err: unknown) {
      const reqForce = (err as { requires_force?: boolean }).requires_force;
      if (reqForce) setCurrentForceRequired(true);
      setStatusMessage(err instanceof Error ? err.message : 'Tallennus epäonnistui');
      setStatusType('error');
    }
  };

  const handleJump = (e: FormEvent) => {
    e.preventDefault();
    const target = parseInt(jumpTarget, 10);
    if (!Number.isInteger(target) || target < 1 || target > totalPuzzles) {
      setStatusMessage(`Anna pelinumero 1-${totalPuzzles}`);
      setStatusType('warning');
      return;
    }
    selectPuzzleTarget({ display_number: target });
  };

  const handleSwap = async () => {
    if (!csrfToken || currentSlot === null || isFrozen) return;
    const targetDisp = parseInt(swapTarget, 10);
    if (
      !Number.isInteger(targetDisp) ||
      targetDisp < 1 ||
      targetDisp > totalPuzzles ||
      targetDisp === currentDisplayNumber
    ) {
      setStatusMessage(`Anna vaihtopelin numero 1-${totalPuzzles} (ei nykyinen)`);
      setStatusType('warning');
      return;
    }
    const targetSlot = activeSlots[targetDisp - 1];
    if (targetSlot === undefined || targetSlot === currentSlot) return;

    try {
      await swapMutation.mutateAsync({ slotA: currentSlot, slotB: targetSlot });
      setStatusMessage('Pelit vaihdettu keskenään onnistuneesti!');
      setStatusType('success');
      setSwapTarget('');
      selectPuzzleTarget({ slot: targetSlot });
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Vaihto epäonnistui');
      setStatusType('error');
    }
  };

  const handleDelete = async (targetSlot: number) => {
    if (!csrfToken) return;
    const number = activeSlots.indexOf(targetSlot) + 1;
    const what = number
      ? `pelin ${number} (slotti ${targetSlot}) kierrosta`
      : `slotin ${targetSlot}`;
    if (!window.confirm(`Haluatko varmasti poistaa ${what}?`)) return;

    setStatusMessage(null);
    try {
      const refreshed = await deleteMutation.mutateAsync(targetSlot);
      setStatusMessage(`Slotti ${targetSlot} poistettu.`);
      setStatusType('success');
      if (targetSlot === newSlot) {
        setNewSlot('');
      }
      if (refreshed && refreshed.slots.length > 0) {
        selectPuzzleTarget({ slot: refreshed.slots[0] });
      } else {
        selectPuzzleTarget(null);
      }
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Poisto epäonnistui');
      setStatusType('error');
    }
  };

  const handleReactivate = async () => {
    if (!csrfToken || currentSlot === null) return;
    try {
      await saveMutation.mutateAsync({
        slot: currentSlot,
        letters: activeLetters,
        center: activeCenter,
        force: true,
      });
      setStatusMessage('Peli palautettu onnistuneesti kiertoon!');
      setStatusType('success');
      selectPuzzleTarget({ slot: currentSlot });
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Palautus epäonnistui');
      setStatusType('error');
    }
  };

  const handlePreviewForm = () => {
    if (!csrfToken || !newLetters || !newCenter) return;
    setPreviewTarget({
      letters: newLetters,
      center: newCenter,
    });
  };

  const savePuzzlePayload = async (
    payload: { slot?: number; letters: string; center: string; force?: boolean },
    successMessage: (res: { slot: number; display_number: number }) => string,
  ): Promise<void> => {
    if (!csrfToken) return;
    setStatusMessage(null);
    try {
      const res = await saveMutation.mutateAsync(payload);
      setStatusMessage(successMessage(res));
      setStatusType('success');
      setFormForceRequired(false);
      selectPuzzleTarget({ slot: res.slot });
    } catch (err: unknown) {
      const reqForce = (err as { requires_force?: boolean }).requires_force;
      if (reqForce) {
        setFormForceRequired(true);
        if (payload.slot === undefined) {
          setNewLetters(payload.letters);
          setNewCenter(payload.center);
          setNewSlot('');
        }
      }
      setStatusMessage(err instanceof Error ? err.message : 'Tallennus epäonnistui');
      setStatusType('error');
      throw err;
    }
  };

  const handleCloneAsNew = async () => {
    if (!activeLetters || !activeCenter) return;
    await savePuzzlePayload(
      { letters: activeLetters, center: activeCenter, force: true },
      (res) => `Kopioitu uudeksi peliksi (peli #${res.display_number}, slotti ${res.slot})!`,
    ).catch(() => undefined);
  };

  const handleSaveForm = async (overrideForce = false) => {
    if (!newLetters || !newCenter) return;
    const payload: { slot?: number; letters: string; center: string; force?: boolean } = {
      letters: newLetters,
      center: newCenter,
      force: overrideForce,
    };
    if (typeof newSlot === 'number') {
      if (!Number.isInteger(newSlot) || newSlot < 0) {
        setStatusMessage('Virheellinen slotti');
        setStatusType('error');
        return;
      }
      payload.slot = newSlot;
    }
    await savePuzzlePayload(payload, () => 'Peli tallennettu onnistuneesti!').catch(
      () => undefined,
    );
  };

  const handleAddSuggestion = async (letters: string, center: string): Promise<void> => {
    await savePuzzlePayload({ letters, center }, (res) => {
      setNewLetters('');
      setNewCenter('');
      setNewSlot('');
      return `Ehdotettu peli lisätty kiertoon (peli #${res.display_number}, slotti ${res.slot})!`;
    });
  };

  const handleBlockWord = async (word: string) => {
    if (!csrfToken) return;
    if (!window.confirm(`Estä sana "${word}" tulevista peleistä?`)) return;
    try {
      const res = await blockWordMutation.mutateAsync(word);
      const count =
        res && typeof res === 'object' && 'affected_puzzles' in res
          ? Number((res as { affected_puzzles?: number }).affected_puzzles ?? 0)
          : null;
      setStatusMessage(
        count !== null
          ? `Sana "${word}" estetty (${count} tulevaa peliä päivitetty; jäädytetyt pelit säilyvät ennallaan).`
          : `Sana "${word}" estetty.`,
      );
      setStatusType('success');
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Sanan esto epäonnistui');
      setStatusType('error');
    }
  };

  return (
    <div className="space-y-6 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <PuzzleSlotControls
            currentSlot={currentSlot}
            currentDisplayNumber={currentDisplayNumber}
            canGoFirst={activeSlots.length > 0 && currentSlot !== activeSlots[0]}
            canGoPrev={prevSlot !== null}
            canGoToday={todaySlot !== null && currentSlot !== todaySlot}
            canGoNext={nextSlot !== null}
            canGoLast={
              activeSlots.length > 0 && currentSlot !== activeSlots[activeSlots.length - 1]
            }
            totalPuzzles={totalPuzzles}
            variations={variations}
            activeCenter={activeCenter}
            isActive={isActive}
            isFrozen={isFrozen}
            frozenAt={frozenAt}
            isDirty={isDirty}
            saving={saving}
            loading={loading}
            jumpTarget={jumpTarget}
            swapTarget={swapTarget}
            newLetters={newLetters}
            newCenter={newCenter}
            newSlot={newSlot}
            forceRequired={formForceRequired}
            currentForceRequired={currentForceRequired}
            onJumpTargetChange={(val) => setJumpInput({ slot: currentSlot, value: val })}
            onSwapTargetChange={setSwapTarget}
            onFirst={() => {
              if (activeSlots.length > 0) selectPuzzleTarget({ slot: activeSlots[0] });
            }}
            onPrev={() => {
              if (prevSlot !== null) selectPuzzleTarget({ slot: prevSlot });
            }}
            onToday={() => {
              if (todaySlot !== null) selectPuzzleTarget({ slot: todaySlot });
            }}
            onNext={() => {
              if (nextSlot !== null) selectPuzzleTarget({ slot: nextSlot });
            }}
            onLast={() => {
              if (activeSlots.length > 0) {
                selectPuzzleTarget({ slot: activeSlots[activeSlots.length - 1] });
              }
            }}
            onJump={handleJump}
            onSwap={() => void handleSwap()}
            onCenterSelect={handleCenterSelect}
            onSave={() => void handleSaveCurrent(false)}
            onForceSaveCurrent={() => void handleSaveCurrent(true)}
            onCloneAsNew={() => void handleCloneAsNew()}
            onRestore={handleRestore}
            onDelete={() => {
              if (currentSlot !== null && !isFrozen) void handleDelete(currentSlot);
            }}
            onDeleteForm={
              typeof newSlot === 'number' && newSlot >= 0
                ? () => void handleDelete(newSlot)
                : undefined
            }
            onReactivate={() => void handleReactivate()}
            onToggleCreateMode={() => {
              setNewLetters('');
              setNewCenter('');
              setNewSlot('');
              setFormForceRequired(false);
              setStatusMessage(null);
              showPuzzleWords();
              revealElement('puzzle-letters');
            }}
            onNewLettersChange={(val) => {
              setNewLetters(val);
              setFormForceRequired(false);
            }}
            onNewCenterChange={(val) => {
              setNewCenter(val);
              setFormForceRequired(false);
            }}
            onNewSlotChange={(val) => {
              setNewSlot(val);
              setFormForceRequired(false);
            }}
            onPreviewForm={handlePreviewForm}
            onCreateForm={(force) => void handleSaveForm(force)}
          />

          <SuggestionPanel
            csrfToken={csrfToken}
            onAddSuggestion={handleAddSuggestion}
            onPreviewSuggestion={(sLetters, sCenter) => {
              setNewLetters(sLetters);
              setNewCenter(sCenter);
              setNewSlot('');
              setFormForceRequired(false);
              setStatusMessage(null);
              setPreviewTarget({
                letters: sLetters,
                center: sCenter,
              });
            }}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <AdminWordListPanel
            words={words}
            letters={wordsLetters}
            maxScore={displayedMaxScore}
            loading={wordsLoading}
            onBlock={(word) => void handleBlockWord(word)}
            preview={isDraftPreview ? null : previewTarget}
            onClosePreview={loaded ? showPuzzleWords : undefined}
          />
        </div>
      </div>

      {alertMessage && (
        <AdminStatus
          variant={alertVariant}
          message={alertMessage}
          onDismiss={statusMessage ? () => setStatusMessage(null) : undefined}
        />
      )}
    </div>
  );
}
