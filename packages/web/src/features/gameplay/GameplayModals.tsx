import { useEffect } from 'react';
import type { ThemeId } from '@sanakenno/shared';
import { ArchiveModal } from '../modals/ArchiveModal.js';
import { PuzzleWordsModal } from '../modals/PuzzleWordsModal.js';
import { RulesModal } from '../modals/RulesModal.js';
import { StatsModal } from '../modals/StatsModal.js';
import { ConnectBanner } from '../player-sync/ConnectBanner.js';
import { usePaletteStore } from '../theme/usePaletteStore.js';
import { WelcomeModal } from '../welcome/WelcomeModal.js';
import type { CelebrationOverlayType } from './Celebration.js';
import { SharedModals } from './SharedModals.js';
import { useGameStore } from './useGameStore.js';
import { useUiStore } from './useUiStore.js';

export interface RevealPuzzleTarget {
  puzzleNumber: number;
  displayNumber: number;
}

export interface GameplayModalsProps {
  currentPuzzleNumber: number | null;
  supporterUnlocked?: boolean;
  quickGameOpen?: boolean;
  connectToken: string | null;
  onClearConnectToken: () => void;
  revealPuzzle: RevealPuzzleTarget | null;
  onSetRevealPuzzle: (target: RevealPuzzleTarget | null) => void;
}

export function GameplayModals({
  currentPuzzleNumber,
  supporterUnlocked = false,
  quickGameOpen = false,
  connectToken,
  onClearConnectToken,
  revealPuzzle,
  onSetRevealPuzzle,
}: GameplayModalsProps): React.JSX.Element {
  const showRules = useUiStore((s) => s.showRules);
  const showWelcome = useUiStore((s) => s.showWelcome);
  const showArchive = useUiStore((s) => s.showArchive);
  const showStats = useUiStore((s) => s.showStats);

  useEffect(() => {
    const previewCelebration = (
      type: CelebrationOverlayType = 'nohint-allistyttava',
      palette?: ThemeId,
    ) => {
      if (palette) {
        usePaletteStore.getState().setLocal(palette, true);
      }
      const gameState = useGameStore.getState();
      if (gameState.puzzle && gameState.score === 0) {
        const previewScore =
          type === 'taysikenno'
            ? gameState.puzzle.max_score
            : Math.ceil(gameState.puzzle.max_score * 0.7);
        useGameStore.setState({ score: previewScore });
      }
      useUiStore.getState().setCelebration(type);
    };
    window.sanakennoCelebrate = previewCelebration;
    return () => {
      if (window.sanakennoCelebrate === previewCelebration) {
        delete window.sanakennoCelebrate;
      }
    };
  }, []);

  return (
    <>
      {showWelcome && <WelcomeModal game="sanakenno" />}
      {showRules && (
        <RulesModal
          show={showRules}
          hasBonusWords={supporterUnlocked}
          onClose={() => useUiStore.getState().setShowRules(false)}
        />
      )}
      <SharedModals quickGameOpen={quickGameOpen} />
      {/* Stays mounted behind the answer list so that going back keeps the selected day. */}
      {(showArchive || revealPuzzle !== null) && (
        <ArchiveModal
          show={showArchive}
          onClose={() => useUiStore.getState().setShowArchive(false)}
          onSelectPuzzle={(_puzzleNumber, date) => {
            useUiStore.getState().setViewingPuzzleDate(date);
            useUiStore.getState().setShowArchive(false);
          }}
          onRevealAnswers={(puzzleNumber, displayNumber) => {
            useUiStore.getState().setShowArchive(false);
            onSetRevealPuzzle({ puzzleNumber, displayNumber });
          }}
          currentPuzzleNumber={currentPuzzleNumber}
        />
      )}
      {revealPuzzle !== null && (
        <PuzzleWordsModal
          show={revealPuzzle !== null}
          onClose={() => onSetRevealPuzzle(null)}
          onBack={() => {
            onSetRevealPuzzle(null);
            useUiStore.getState().setShowArchive(true);
          }}
          puzzleNumber={revealPuzzle?.puzzleNumber ?? null}
          displayNumber={revealPuzzle?.displayNumber}
        />
      )}
      {showStats && (
        <StatsModal
          show={showStats}
          supporterUnlocked={supporterUnlocked}
          onClose={() => useUiStore.getState().setShowStats(false)}
        />
      )}
      <ConnectBanner token={connectToken} onClose={onClearConnectToken} />
    </>
  );
}
