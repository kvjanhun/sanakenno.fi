import { SettingsModal } from '../modals/SettingsModal.js';
import { VersionHistoryModal } from '../modals/VersionHistoryModal.js';
import { SyncModal } from '../player-sync/SyncModal.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useUiStore } from './useUiStore.js';

/** Settings and the modals that open from them. Only the settings of the game keys differ by game. */
export function SharedModals({
  quickGameOpen,
  inQuickGame = false,
}: {
  quickGameOpen: boolean;
  inQuickGame?: boolean;
}): React.JSX.Element {
  const showSettings = useUiStore((s) => s.showSettings);
  const showVersionHistory = useUiStore((s) => s.showVersionHistory);
  const showAuth = useUiStore((s) => s.showAuth);
  const sessionCount = useAuthStore((s) => s.sessionCount);
  return (
    <>
      {showSettings && (
        <SettingsModal
          show={showSettings}
          onClose={() => useUiStore.getState().setShowSettings(false)}
          onOpenSync={() => {
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().setShowAuth(true);
          }}
          onOpenVersionHistory={() => {
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().setShowVersionHistory(true);
          }}
          sessionCount={sessionCount}
          quickGameOpen={quickGameOpen}
          inQuickGame={inQuickGame}
        />
      )}
      {showVersionHistory && (
        <VersionHistoryModal
          show={showVersionHistory}
          onClose={() => useUiStore.getState().setShowVersionHistory(false)}
          onBack={() => {
            useUiStore.getState().setShowVersionHistory(false);
            useUiStore.getState().setShowSettings(true);
          }}
        />
      )}
      {showAuth && (
        <SyncModal
          show={showAuth}
          onClose={() => useUiStore.getState().setShowAuth(false)}
          onBack={() => {
            useUiStore.getState().setShowAuth(false);
            useUiStore.getState().setShowSettings(true);
          }}
        />
      )}
    </>
  );
}
