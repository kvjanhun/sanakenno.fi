import { useCallback, useState } from 'react';
import { SettingsModal } from '../modals/SettingsModal.js';
import { SupportModal } from '../modals/SupportModal.js';
import { VersionHistoryModal } from '../modals/VersionHistoryModal.js';
import { SyncModal } from '../player-sync/SyncModal.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { SupporterModal } from '../supporter/SupporterModal.js';
import { useSupporterInfo, useSupporterReturn } from '../supporter/useSupporterStatus.js';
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
  const showSupporter = useUiStore((s) => s.showSupporter);
  const showSupport = useUiStore((s) => s.showSupport);
  const supporterReturnTo = useUiStore((s) => s.supporterReturnTo);
  const supportReturnTo = useUiStore((s) => s.supportReturnTo);
  const syncReturnTo = useUiStore((s) => s.syncReturnTo);
  const showAuth = useUiStore((s) => s.showAuth);
  const sessionCount = useAuthStore((s) => s.sessionCount);
  const { unlocked: supporterUnlocked } = useSupporterInfo();
  const [pendingDemoToken, setPendingDemoToken] = useState<string | null>(null);
  const [demoTokenMissing, setDemoTokenMissing] = useState(false);
  const [checkingSupporterReturn, setCheckingSupporterReturn] = useState(false);

  const clearDemoState = useCallback(() => {
    setPendingDemoToken(null);
    setDemoTokenMissing(false);
  }, []);

  const clearReturnChain = useCallback(() => {
    useUiStore.setState({
      supporterReturnTo: null,
      supportReturnTo: null,
      syncReturnTo: null,
    });
  }, []);

  const handleReturn = useCallback((demoToken?: string, missingDemoToken?: boolean) => {
    setPendingDemoToken(demoToken ?? null);
    setDemoTokenMissing(missingDemoToken === true);
    useUiStore.getState().openSupporter(null);
  }, []);
  useSupporterReturn(handleReturn, setCheckingSupporterReturn);

  const syncBackLabel =
    syncReturnTo === 'supporter'
      ? 'Takaisin tukijaetuihin'
      : syncReturnTo === 'support'
        ? 'Takaisin yhteydenottoon'
        : 'Takaisin asetuksiin';

  return (
    <>
      {showSettings && (
        <SettingsModal
          show={showSettings}
          onClose={() => useUiStore.getState().setShowSettings(false)}
          onOpenSync={() => {
            clearDemoState();
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().openSync('settings');
          }}
          onOpenVersionHistory={() => {
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().setShowVersionHistory(true);
          }}
          onOpenSupporter={() => {
            clearDemoState();
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().openSupporter('settings');
          }}
          onOpenSupport={() => {
            clearDemoState();
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().openSupport('settings');
          }}
          supporterUnlocked={supporterUnlocked}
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
      {showSupporter && (
        <SupporterModal
          show={showSupporter}
          returnPath={inQuickGame ? '/pikakenno' : '/'}
          initialDemoToken={pendingDemoToken}
          demoTokenMissing={demoTokenMissing}
          checkingPayment={checkingSupporterReturn}
          onClearDemoState={clearDemoState}
          onClose={() => {
            clearDemoState();
            useUiStore.getState().setShowSupporter(false);
            clearReturnChain();
          }}
          onBack={
            supporterReturnTo === 'settings'
              ? () => {
                  clearDemoState();
                  useUiStore.getState().setShowSupporter(false);
                  clearReturnChain();
                  useUiStore.getState().setShowSettings(true);
                }
              : undefined
          }
          onOpenSync={() => {
            useUiStore.getState().openSync('supporter');
          }}
          onOpenSupport={() => {
            useUiStore.getState().openSupport('supporter');
          }}
        />
      )}
      {showSupport && (
        <SupportModal
          show={showSupport}
          onClose={() => {
            clearDemoState();
            useUiStore.getState().setShowSupport(false);
            clearReturnChain();
          }}
          onBack={
            supportReturnTo === 'settings'
              ? () => {
                  clearDemoState();
                  useUiStore.getState().setShowSupport(false);
                  clearReturnChain();
                  useUiStore.getState().setShowSettings(true);
                }
              : supportReturnTo === 'supporter'
                ? () => {
                    useUiStore.getState().setShowSupport(false);
                    useUiStore.getState().setShowSupporter(true);
                  }
                : undefined
          }
          backLabel={
            supportReturnTo === 'supporter' ? 'Takaisin tukijaetuihin' : 'Takaisin asetuksiin'
          }
          onOpenSync={() => {
            useUiStore.getState().openSync('support');
          }}
        />
      )}
      {showAuth && (
        <SyncModal
          show={showAuth}
          backLabel={syncBackLabel}
          onClose={() => {
            clearDemoState();
            useUiStore.getState().setShowAuth(false);
            clearReturnChain();
          }}
          onBack={
            syncReturnTo === 'supporter'
              ? () => {
                  useUiStore.getState().setShowAuth(false);
                  useUiStore.getState().setShowSupporter(true);
                }
              : syncReturnTo === 'support'
                ? () => {
                    useUiStore.getState().setShowAuth(false);
                    useUiStore.getState().setShowSupport(true);
                  }
                : () => {
                    clearDemoState();
                    useUiStore.getState().setShowAuth(false);
                    clearReturnChain();
                    useUiStore.getState().setShowSettings(true);
                  }
          }
        />
      )}
    </>
  );
}
