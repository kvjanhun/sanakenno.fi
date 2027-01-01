import { useCallback, useEffect, useMemo, useState } from 'react';
import { TabletSmartphoneIcon, TrashIcon, UnlinkIcon, type IconProps } from '../gameplay/icons.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { MenuRow } from '../modals/MenuRow.js';
import { ModalShell } from '../modals/ModalShell.js';
import { SideBySide } from '../modals/SideBySide.js';
import { pairIcons } from '../theme/ColorIcon.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { playerErrorMessage } from './player-error-message.js';
import {
  EMPTY_FIELD_ACTION_STYLE,
  SyncModalSubViews,
  type SyncSubViewMode,
} from './SyncModalSubViews.js';
import { useAuthStore } from './useAuthStore.js';

const UnlinkDeviceIcon = pairIcons(UnlinkIcon, 'broken-link', 24);
const OtherDevicesIcon = pairIcons(TabletSmartphoneIcon, 'smartphone-tablet', 24);

/** Always a line icon, because red means deleting. As wide as the color icons above it. */
function ResetIcon({ style, ...props }: IconProps): React.JSX.Element {
  return <TrashIcon {...props} style={{ ...style, marginInline: useColorIcons() ? 2 : 0 }} />;
}

export interface SyncModalProps {
  show: boolean;
  onClose: () => void;
  onBack?: () => void;
  backLabel?: string;
}

type ViewMode = 'options' | SyncSubViewMode;

export function SyncModal({
  show,
  onClose,
  onBack,
  backLabel = 'Takaisin asetuksiin',
}: SyncModalProps): React.JSX.Element {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const sessionCount = useAuthStore((s) => s.sessionCount);
  const [mode, setMode] = useState<ViewMode>('options');
  const [codeInput, setCodeInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);
  const [ticketData, setTicketData] = useState<{ ticket: string; code: string } | null>(null);
  const [isTicketLoading, setIsTicketLoading] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [wasShown, setWasShown] = useState(false);

  // Set in the opening render itself, so the create button never flashes before the request starts.
  if (show !== wasShown) {
    setWasShown(show);
    setTicketError(null);
    if (show && isLoggedIn) setIsTicketLoading(true);
  }

  const connectUrl = useMemo(() => {
    if (!ticketData) return '';
    return `${window.location.origin}/?connect=${encodeURIComponent(ticketData.ticket)}`;
  }, [ticketData]);

  const fetchTransferTicket = useCallback(() => {
    setIsTicketLoading(true);
    setTicketError(null);
    useAuthStore.getState().clearError();
    void useAuthStore
      .getState()
      .requestTransferTicket()
      .then((res) => {
        setTicketData({ ticket: res.ticket, code: res.code });
      })
      .catch((err: unknown) => {
        setTicketData(null);
        setTicketError(playerErrorMessage(err, 'Koodin luominen epäonnistui'));
      })
      .finally(() => {
        setIsTicketLoading(false);
      });
  }, []);

  useEffect(() => {
    if (show) {
      useAuthStore.getState().clearError();
      if (useAuthStore.getState().isLoggedIn) {
        void useAuthStore.getState().flushPendingSync();
        void useAuthStore.getState().refreshSessionCount();
        fetchTransferTicket();
      }
    } else {
      setMode('options');
      setCodeInput('');
      setEmailInput('');
      setCopiedTarget(null);
      setTicketData(null);
      setIsTicketLoading(false);
      useAuthStore.getState().clearError();
    }
  }, [show, fetchTransferTicket]);

  const openSubView = useCallback((nextMode: SyncSubViewMode) => {
    useAuthStore.getState().clearError();
    setMode(nextMode);
  }, []);

  const returnToOptions = useCallback(() => {
    useAuthStore.getState().clearError();
    setMode('options');
  }, []);

  const copyText = useCallback(async (text: string, target: 'code' | 'link') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      useAuthStore.setState({ error: 'Kopiointi leikepöydälle epäonnistui' });
    }
  }, []);

  const handleUseCode = useCallback(async () => {
    const input = codeInput.trim();
    if (!input) return;
    // A copied or e-mailed connect link pairs like the ticket it carries.
    const token = /[?&]connect=([^&#\s]+)/.exec(input)?.[1] ?? input;
    await useAuthStore.getState().useTransfer(token);
    if (!useAuthStore.getState().error) {
      useUiStore.getState().showToast('Laite yhdistetty', 'ok', 3000);
      onClose();
    }
  }, [codeInput, onClose]);

  const handleUnlink = useCallback(
    async (clearLocalProgress: boolean) => {
      await useAuthStore.getState().logout({ clearLocalProgress });
      if (!clearLocalProgress) useUiStore.getState().showToast('Laite irrotettu', 'ok', 3000);
      onClose();
    },
    [onClose],
  );

  const handleRemoveOthers = useCallback(async () => {
    await useAuthStore.getState().rotatePlayerKey();
    if (useAuthStore.getState().error) return;
    useUiStore.getState().showToast('Muut laitteet poistettu', 'ok', 3000);
    onClose();
  }, [onClose]);

  const handleSendEmail = useCallback(async () => {
    const email = emailInput.trim();
    if (!email || !email.includes('@')) {
      useAuthStore.setState({ error: 'Tarkista sähköpostiosoite' });
      return;
    }
    await useAuthStore.getState().sendTransferEmail(email);
    if (!useAuthStore.getState().error) {
      setMode('sent');
    }
  }, [emailInput]);

  const isOptionsMode = mode === 'options';
  const optionsError = error ?? ticketError;

  return (
    <ModalShell
      show={show}
      title="Tallennus ja synkronointi"
      titleId="sync-modal-title"
      onClose={onClose}
      onBack={isOptionsMode ? onBack : returnToOptions}
      backLabel={isOptionsMode ? backLabel : 'Takaisin synkronointiin'}
      onEscape={isOptionsMode ? (onBack ?? onClose) : returnToOptions}
    >
      {isOptionsMode ? (
        <div className="text-sm" style={{ color: 'var(--color-text-primary)' }}>
          <SideBySide
            gap="gap-4"
            first={
              <>
                <p style={{ color: 'var(--color-text-primary)' }}>
                  Pelitilanteesi tallentuu pilveen. Voit yhdistää toisen laitteen jakamalla koodin
                  tai linkin.
                </p>

                {optionsError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--color-bg-secondary)',
                      color: 'var(--color-error)',
                    }}
                  >
                    {optionsError}
                  </div>
                )}

                <div
                  className="p-3 rounded-xl space-y-2.5"
                  style={{ backgroundColor: 'var(--color-bg-secondary)' }}
                >
                  <span
                    className="text-sm font-bold block"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Tämän laitteen yhdistämiskoodi
                  </span>
                  {!ticketData && !isTicketLoading ? (
                    <>
                      <p className="text-xs" style={{ color: 'var(--color-text-primary)' }}>
                        Luo yhdistämiskoodi tai -linkki, jos haluat siirtää tämän laitteen
                        pelitiedot toiselle laitteelle.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={fetchTransferTicket}
                          className="flex-1 min-h-9 px-3 py-2 rounded-lg border-none text-xs font-semibold whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--color-action)',
                            color: 'var(--color-on-action)',
                          }}
                        >
                          Luo yhdistämiskoodi
                        </button>
                        <button
                          type="button"
                          onClick={() => openSubView('email')}
                          className="flex-1 min-h-9 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--color-raised)',
                            borderColor: 'var(--color-outline)',
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          Lähetä sähköpostitse
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex gap-2 items-center">
                        <div
                          tabIndex={0}
                          role="region"
                          aria-label="Tämän laitteen yhdistämiskoodi"
                          className="flex-1 min-w-0 h-10 px-3 rounded-lg text-sm font-mono font-bold tracking-widest border overflow-x-auto whitespace-nowrap flex items-center justify-center select-all cursor-text focus:outline-none focus:ring-1 focus:ring-[var(--color-link)]"
                          style={{
                            backgroundColor: 'var(--color-raised)',
                            borderColor: 'var(--color-outline)',
                            color: 'var(--color-link)',
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'var(--color-border) transparent',
                            WebkitOverflowScrolling: 'touch',
                          }}
                        >
                          {isTicketLoading ? (
                            <span className="text-xs font-normal text-[var(--color-text-primary)]">
                              Luodaan koodia...
                            </span>
                          ) : (
                            ticketData?.code
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(ticketData?.code ?? '', 'code')}
                          disabled={isTicketLoading || !ticketData}
                          aria-label={copiedTarget === 'code' ? 'Kopioitu!' : 'Kopioi koodi'}
                          className="h-10 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer shrink-0 transition-opacity hover:opacity-90 disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--color-action)',
                            color: 'var(--color-on-action)',
                          }}
                        >
                          <span className="inline-grid [grid-template-areas:'stack'] items-center justify-center">
                            <span
                              aria-hidden="true"
                              className="invisible [grid-area:stack] select-none pointer-events-none"
                            >
                              Kopioitu!
                            </span>
                            <span className="[grid-area:stack]">
                              {copiedTarget === 'code' ? 'Kopioitu!' : 'Kopioi'}
                            </span>
                          </span>
                        </button>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--color-text-primary)' }}>
                        Kertakäyttöinen koodi ja linkki ovat voimassa 15 minuuttia.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {connectUrl && (
                          <button
                            type="button"
                            onClick={() => copyText(connectUrl, 'link')}
                            disabled={isTicketLoading}
                            className="flex-1 min-h-9 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--color-raised)',
                              borderColor: 'var(--color-outline)',
                              color: 'var(--color-text-primary)',
                            }}
                          >
                            <span className="inline-grid [grid-template-areas:'stack'] items-center justify-center">
                              <span
                                aria-hidden="true"
                                className="invisible [grid-area:stack] select-none pointer-events-none"
                              >
                                Linkki kopioitu!
                              </span>
                              <span className="[grid-area:stack]">
                                {copiedTarget === 'link' ? 'Linkki kopioitu!' : 'Kopioi linkki'}
                              </span>
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openSubView('email')}
                          className="flex-1 min-h-9 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--color-raised)',
                            borderColor: 'var(--color-outline)',
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          Lähetä sähköpostitse
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            }
            second={
              <>
                <div
                  className="p-3 rounded-xl space-y-2"
                  style={{ backgroundColor: 'var(--color-bg-secondary)' }}
                >
                  <span
                    className="text-sm font-bold block"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Yhdistä toinen laite
                  </span>
                  <label
                    htmlFor="sync-pairing-code-input"
                    className="text-xs block"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Syötä toisen laitteen 6-numeroinen koodi tai liitä yhdistämislinkki tähän:
                  </label>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleUseCode();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      id="sync-pairing-code-input"
                      name="pairingCode"
                      type="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                      placeholder="Esim. 123-456"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      className="flex-1 min-w-0 min-h-9 px-3 py-1.5 rounded-lg text-base sm:text-xs font-mono border focus:border-[var(--color-link)]"
                      style={{
                        backgroundColor: 'var(--color-raised)',
                        borderColor: 'var(--color-outline)',
                        color: 'var(--color-text-primary)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={isLoading || !codeInput.trim()}
                      className="min-h-9 px-3 py-1.5 rounded-lg border-none text-xs font-semibold cursor-pointer shrink-0 transition-opacity hover:opacity-90 disabled:opacity-50"
                      style={
                        codeInput.trim()
                          ? {
                              backgroundColor: 'var(--color-action)',
                              color: 'var(--color-on-action)',
                            }
                          : EMPTY_FIELD_ACTION_STYLE
                      }
                    >
                      {isLoading ? 'Yhdistetään...' : 'Yhdistä'}
                    </button>
                  </form>
                </div>

                <div
                  className="p-2.5 rounded-xl space-y-1.5"
                  style={{ backgroundColor: 'var(--color-bg-secondary)' }}
                >
                  {sessionCount > 1 && (
                    <MenuRow
                      icon={UnlinkDeviceIcon}
                      label="Irrota tämä laite"
                      onClick={() => openSubView('confirmUnlink')}
                      signsOut
                    />
                  )}
                  {isLoggedIn && (
                    <MenuRow
                      icon={OtherDevicesIcon}
                      label="Poista muut laitteet"
                      onClick={() => openSubView('confirmRemoveOthers')}
                      signsOut
                    />
                  )}
                  <MenuRow
                    icon={ResetIcon}
                    label="Nollaa tämän laitteen pelitiedot"
                    onClick={() => openSubView('confirmReset')}
                    destructive
                  />
                </div>
              </>
            }
          />
        </div>
      ) : (
        <SyncModalSubViews
          mode={mode}
          emailInput={emailInput}
          onEmailInputChange={setEmailInput}
          error={error}
          isLoading={isLoading}
          onReturnToOptions={returnToOptions}
          onSendEmail={handleSendEmail}
          onUnlink={handleUnlink}
          onRemoveOthers={handleRemoveOthers}
        />
      )}
    </ModalShell>
  );
}
