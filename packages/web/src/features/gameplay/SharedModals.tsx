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
  const showAuth = useUiStore((s) => s.showAuth);
  const sessionCount = useAuthStore((s) => s.sessionCount);
  const { unlocked: supporterUnlocked } = useSupporterInfo();
  const [pendingDemoToken, setPendingDemoToken] = useState<string | null>(null);
  const [checkingSupporterReturn, setCheckingSupporterReturn] = useState(false);

  const handleReturn = useCallback((demoToken?: string) => {
    setPendingDemoToken(demoToken ?? null);
    useUiStore.getState().openSupporter(null);
  }, []);
  useSupporterReturn(handleReturn, setCheckingSupporterReturn);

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
          onOpenSupporter={() => {
            useUiStore.getState().setShowSettings(false);
            useUiStore.getState().openSupporter('settings');
          }}
          onOpenSupport={() => {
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
          checkingPayment={checkingSupporterReturn}
          onClose={() => {
            setPendingDemoToken(null);
            useUiStore.getState().setShowSupporter(false);
          }}
          onBack={
            supporterReturnTo === 'settings'
              ? () => {
                  setPendingDemoToken(null);
                  useUiStore.getState().setShowSupporter(false);
                  useUiStore.getState().setShowSettings(true);
                }
              : undefined
          }
          onOpenSync={() => {
            setPendingDemoToken(null);
            useUiStore.getState().setShowSupporter(false);
            useUiStore.getState().setShowAuth(true);
          }}
          onOpenSupport={() => {
            setPendingDemoToken(null);
            useUiStore.getState().setShowSupporter(false);
            useUiStore.getState().openSupport('supporter');
          }}
        />
      )}
      {showSupport && (
        <SupportModal
          show={showSupport}
          onClose={() => useUiStore.getState().setShowSupport(false)}
          onBack={
            supportReturnTo === 'settings'
              ? () => {
                  useUiStore.getState().setShowSupport(false);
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
            useUiStore.getState().setShowSupport(false);
            useUiStore.getState().setShowAuth(true);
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
