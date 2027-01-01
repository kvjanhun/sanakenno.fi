import { useEffect, useState } from 'react';
import { formatFinnishDate, parseSqliteUtcTimestampToHelsinkiDate, RANKS } from '@sanakenno/shared';
import { postSupporterCheckout, postSupporterDemoComplete } from '../../api/client.js';
import {
  CalendarIcon,
  CheckCircleIcon,
  HeartIcon,
  HelpCircleIcon,
  LinkIcon,
  PaletteIcon,
  SparklesIcon,
  WifiOffIcon,
} from '../gameplay/icons.js';
import { ModalShell } from '../modals/ModalShell.js';
import { SideBySide } from '../modals/SideBySide.js';
import { playerErrorMessage } from '../player-sync/player-error-message.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { rankColor } from '../theme/rank-colors.js';
import { useSupporterInfo } from './useSupporterStatus.js';

export interface SupporterModalProps {
  show: boolean;
  onClose: () => void;
  onBack?: () => void;
  onOpenSync?: () => void;
  onOpenSupport?: () => void;
  /** Which game the player opened the modal from, used for checkout return path. */
  returnPath?: '/' | '/pikakenno';
  /** Staging/dev demo token received when returning from a demo checkout redirect. */
  initialDemoToken?: string | null;
}

const PREVIEW_RANKS = RANKS.filter((_, i) => i % 2 === 1).map((rank) => rank.name);

/**
 * Supporter perks and one-time unlock modal (`"Tue Sanakennoa"`).
 * Works across both Sanakenno and Pikakenno with staging demo checkout support
 * and graceful states for unavailable checkout, offline mode, and active supporters.
 */
export function SupporterModal({
  show,
  onClose,
  onBack,
  onOpenSync,
  onOpenSupport,
  returnPath = '/',
  initialDemoToken = null,
}: SupporterModalProps): React.JSX.Element {
  const { unlocked, checkoutAvailable, supporterSince, refresh } = useSupporterInfo();
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [demoToken, setDemoToken] = useState<string | null>(initialDemoToken);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDemoToken(initialDemoToken);
  }, [initialDemoToken]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const sinceDate = supporterSince ? parseSqliteUtcTimestampToHelsinkiDate(supporterSince) : null;
  const formattedSince = sinceDate ? formatFinnishDate(sinceDate) : null;

  const handleStartCheckout = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const token = await useAuthStore.getState().ensurePlayerInitialized();
      if (!token) {
        setError('Yhteys palvelimeen epäonnistui. Yritä hetken kuluttua uudelleen.');
        return;
      }
      const res = await postSupporterCheckout(token, { return_path: returnPath });
      if (res.demo_token) {
        setDemoToken(res.demo_token);
        return;
      }
      window.location.assign(res.checkout_url);
    } catch (err) {
      setError(playerErrorMessage(err, 'Maksun aloittaminen epäonnistui.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDemo = async () => {
    if (!demoToken) return;
    setError(null);
    setIsBusy(true);
    try {
      const token = await useAuthStore.getState().ensurePlayerInitialized();
      if (!token) {
        setError('Yhteys palvelimeen epäonnistui. Yritä hetken kuluttua uudelleen.');
        return;
      }
      await postSupporterDemoComplete(token, demoToken);
      setDemoToken(null);
      await refresh();
    } catch (err) {
      setError(playerErrorMessage(err, 'Tukijaetujen aktivointi epäonnistui.'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ModalShell
      show={show}
      title="Tue Sanakennoa"
      titleId="supporter-modal-title"
      onClose={onClose}
      onBack={onBack}
      backLabel="Takaisin asetuksiin"
    >
      <SideBySide
        gap="gap-4"
        first={
          <div className="space-y-3">
            <div
              className="p-3 rounded-xl space-y-1.5"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              <div className="flex items-center gap-2">
                <HeartIcon size={16} style={{ color: 'var(--color-link)' }} />
                <h3
                  className="text-sm font-bold m-0"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Tukijaedut pysyvästi
                </h3>
              </div>
              <p
                className="m-0 text-xs leading-relaxed"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Sanakenno on mainokseton, itsenäinen sanapeli. Kertaluonteinen tuki auttaa pitämään
                pelin käynnissä ja avaa kaikki tukijaedut pysyvästi.
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-bold m-0" style={{ color: 'var(--color-text-primary)' }}>
                Mitä saat mukaan
              </h3>
              <ul
                className="m-0 p-2.5 rounded-xl list-none space-y-2.5"
                style={{ backgroundColor: 'var(--color-bg-secondary)' }}
              >
                <li className="flex items-start gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: 'var(--color-raised)',
                      color: 'var(--color-link)',
                    }}
                  >
                    <PaletteIcon size={15} strokeWidth={2.25} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-bold"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        Omat väriteemat
                      </span>
                      <span className="flex items-center gap-0.5" aria-hidden="true">
                        {PREVIEW_RANKS.map((rank) => (
                          <span
                            key={rank}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: rankColor(rank) }}
                          />
                        ))}
                      </span>
                    </div>
                    <p
                      className="m-0 text-[11px] leading-snug"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Kaikki 8 väriteemaa Sanakennoon ja Pikakennoon. &quot;Pelin mukaan&quot; ja
                      &quot;Hiili&quot; pysyvät aina maksuttomina.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: 'var(--color-raised)',
                      color: 'var(--color-link)',
                    }}
                  >
                    <SparklesIcon size={15} strokeWidth={2.25} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div
                      className="text-xs font-bold"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Lisäsanat
                    </div>
                    <p
                      className="m-0 text-[11px] leading-snug"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Ylimääräiset hyväksytyt sanat omine pisteineen, synkronointeineen ja
                      saavutuksineen molemmissa peleissä.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: 'var(--color-raised)',
                      color: 'var(--color-link)',
                    }}
                  >
                    <ColorIcon line={CalendarIcon} flat="calendar" size={15} colorSize={20} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div
                      className="text-xs font-bold"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Pikakennon arkisto
                    </div>
                    <p
                      className="m-0 text-[11px] leading-snug"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Aiemmat Pikakennot pelattaviksi jälkikäteen milloin vain.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        }
        second={
          <div className="space-y-3">
            {unlocked ? (
              <div
                data-testid="supporter-active-card"
                className="p-3 rounded-xl space-y-2.5"
                style={{
                  backgroundColor: 'var(--color-message-ok)',
                  color: 'var(--color-on-message-ok)',
                }}
              >
                <div className="flex items-center gap-2">
                  <CheckCircleIcon size={18} />
                  <h3 className="text-sm font-bold m-0">Kiitos tuestasi!</h3>
                </div>
                <p className="m-0 text-xs leading-relaxed">
                  {formattedSince
                    ? `Tukijaedut ovat käytössäsi pysyvästi (${formattedSince} alkaen).`
                    : 'Kaikki tukijaedut ovat käytössäsi tässä pelissä.'}
                </p>
                {onOpenSync && (
                  <button
                    type="button"
                    onClick={onOpenSync}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--color-action)',
                      color: 'var(--color-on-action)',
                    }}
                  >
                    <LinkIcon size={13} />
                    <span>Synkronoi toiselle laitteelle</span>
                  </button>
                )}
              </div>
            ) : (
              <div
                className="p-3 rounded-xl space-y-2.5"
                style={{ backgroundColor: 'var(--color-bg-secondary)' }}
              >
                {!isOnline ? (
                  <div
                    data-testid="supporter-offline-notice"
                    className="flex items-start gap-2 text-xs leading-relaxed"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    <WifiOffIcon
                      size={16}
                      className="shrink-0 mt-0.5"
                      style={{ color: 'var(--color-text-secondary)' }}
                    />
                    <span>
                      Tukijaetujen avaaminen vaatii verkkoyhteyden. Yhdistä verkkoon ja yritä
                      uudelleen.
                    </span>
                  </div>
                ) : demoToken ? (
                  <div data-testid="supporter-demo-confirm" className="space-y-2.5">
                    <div className="space-y-1">
                      <h3
                        className="text-sm font-bold m-0"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        Esikatselumaksu (staging)
                      </h3>
                      <p
                        className="m-0 text-xs leading-relaxed"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        Tämä on testitilan maksuvahvistus. Oikeaa veloitusta ei tehdä, ja tukijaedut
                        avautuvat tälle pelaajalle heti.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDemoToken(null)}
                        className="py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--color-raised)',
                          borderColor: 'var(--color-outline)',
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        Peruuta
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid="supporter-demo-confirm-button"
                        onClick={() => void handleConfirmDemo()}
                        className="py-2 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer disabled:opacity-60 transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--color-action)',
                          color: 'var(--color-on-action)',
                        }}
                      >
                        {isBusy ? 'Avataan...' : 'Vahvista ja avaa edut'}
                      </button>
                    </div>
                  </div>
                ) : !checkoutAvailable ? (
                  <div data-testid="supporter-coming-soon" className="space-y-1">
                    <h3
                      className="text-sm font-bold m-0"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Tulossa pian
                    </h3>
                    <p
                      className="m-0 text-xs leading-relaxed"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Maksutavan käyttöönotto on vielä kesken. Kaikki yllä olevat edut avautuvat
                      heti, kun maksaminen julkaistaan.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p
                      className="m-0 text-xs leading-relaxed"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Kertamaksu avaa edut nykyiselle pelaajatunnisteellesi, ja voit synkronoida ne
                      kaikille laitteillesi.
                    </p>
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid="supporter-checkout-button"
                      onClick={() => void handleStartCheckout()}
                      className="w-full py-2.5 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer disabled:opacity-60 transition-opacity hover:opacity-90 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
                      style={{
                        backgroundColor: 'var(--color-action)',
                        color: 'var(--color-on-action)',
                      }}
                    >
                      {isBusy ? 'Avataan maksua...' : 'Avaa tukijaedut'}
                    </button>
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="m-0 text-xs font-medium"
                    style={{ color: 'var(--color-error)' }}
                  >
                    {error}
                  </p>
                )}
              </div>
            )}

            <div
              className="p-2.5 rounded-xl space-y-1.5"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              {!unlocked && onOpenSync && (
                <button
                  type="button"
                  onClick={onOpenSync}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--color-raised)',
                    borderColor: 'var(--color-outline)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <LinkIcon size={13} style={{ color: 'var(--color-icon)' }} />
                  <span>Oletko jo tukija? Synkronoi laite</span>
                </button>
              )}

              {onOpenSupport && (
                <button
                  type="button"
                  data-testid="supporter-open-support-button"
                  onClick={onOpenSupport}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--color-raised)',
                    borderColor: 'var(--color-outline)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <HelpCircleIcon size={14} style={{ color: 'var(--color-icon)' }} />
                  <span>Kysyttävää? Ota yhteyttä</span>
                </button>
              )}
            </div>
          </div>
        }
      />
    </ModalShell>
  );
}
