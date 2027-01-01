import { formatFinnishDate, parseSqliteUtcTimestampToHelsinkiDate, RANKS } from '@sanakenno/shared';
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
import { ColorIcon, IconTile } from '../theme/ColorIcon.js';
import { rankColor } from '../theme/rank-colors.js';
import { useSupporterCheckout } from './useSupporterCheckout.js';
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
  /** True when `?supporter=demo` arrived without a usable token parameter. */
  demoTokenMissing?: boolean;
  /** True while verifying supporter status after a `?supporter=success` return redirect. */
  checkingPayment?: boolean;
  /** Clears parent pending demo token / missing-token notice after cancel, start, or completion. */
  onClearDemoState?: () => void;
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
  demoTokenMissing = false,
  checkingPayment = false,
  onClearDemoState,
}: SupporterModalProps): React.JSX.Element {
  const { unlocked, checkoutAvailable, supporterSince, refresh } = useSupporterInfo();
  const {
    isOnline,
    demoToken,
    isBusy,
    error,
    handleCancelDemo,
    handleStartCheckout,
    handleConfirmDemo,
  } = useSupporterCheckout({
    show,
    returnPath,
    initialDemoToken,
    checkingPayment,
    refresh,
    onClearDemoState,
  });

  const sinceDate = supporterSince ? parseSqliteUtcTimestampToHelsinkiDate(supporterSince) : null;
  const formattedSince = sinceDate ? formatFinnishDate(sinceDate) : null;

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
        gap="gap-3 phone-side:min-[640px]:gap-2.5"
        first={
          <div className="flex flex-col gap-1.5 phone-side:min-[640px]:gap-1">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Mitä saat mukaan
            </h3>
            <ul
              className="p-2.5 rounded-xl list-none flex flex-col gap-2.5 phone-side:min-[640px]:gap-2"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              <li className="flex items-start gap-2.5">
                <div className="mt-0.5 shrink-0">
                  <IconTile
                    line={PaletteIcon}
                    flat="palette"
                    size={15}
                    colorSize={28}
                    strokeWidth={2.25}
                    background="var(--color-raised)"
                    color="var(--color-link)"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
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
                    className="text-[11px] leading-snug"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Kaikki 8 väriteemaa Sanakennoon ja Pikakennoon. &quot;Pelin mukaan&quot; ja
                    &quot;Hiili&quot; pysyvät aina maksuttomina.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="mt-0.5 shrink-0">
                  <IconTile
                    line={SparklesIcon}
                    flat="sparkles"
                    size={15}
                    colorSize={28}
                    strokeWidth={2.25}
                    background="var(--color-raised)"
                    color="var(--color-link)"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
                    Lisäsanat
                  </div>
                  <p
                    className="text-[11px] leading-snug"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Ylimääräiset hyväksytyt sanat löydettyjen sanojen joukossa (n/N), omine
                    yhteenvetoineen ja saavutuksineen molemmissa peleissä. Ne eivät vaikuta pelin
                    pisteisiin, tasoon, apuihin, putkeen tai Pikakennon aikaan.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="mt-0.5 shrink-0">
                  <IconTile
                    line={CalendarIcon}
                    flat="calendar"
                    size={15}
                    colorSize={28}
                    strokeWidth={2.25}
                    background="var(--color-raised)"
                    color="var(--color-link)"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
                    Pikakennon arkisto
                  </div>
                  <p
                    className="text-[11px] leading-snug"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    Aiemmat Pikakennot pelattaviksi jälkikäteen milloin vain.
                  </p>
                </div>
              </li>
            </ul>
          </div>
        }
        second={
          <>
            <div
              className="order-first phone-side:min-[640px]:order-none p-3 phone-side:min-[640px]:p-2 rounded-xl flex flex-col gap-1.5 phone-side:min-[640px]:gap-1"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              <div className="flex items-center gap-2">
                <ColorIcon
                  line={HeartIcon}
                  flat="heart"
                  size={16}
                  colorSize={22}
                  style={{ color: 'var(--color-link)' }}
                />
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                  Tukijaedut pysyvästi
                </h3>
              </div>
              <p
                className="text-xs leading-relaxed phone-side:min-[640px]:leading-snug"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Sanakenno on mainokseton, itsenäinen sanapeli. Kertaluonteinen tuki auttaa pitämään
                pelin käynnissä ja avaa kaikki tukijaedut pysyvästi.
              </p>
            </div>

            {unlocked ? (
              <div
                data-testid="supporter-active-card"
                className="p-3 phone-side:min-[640px]:p-2 rounded-xl flex flex-col gap-2.5 phone-side:min-[640px]:gap-1.5"
                style={{
                  backgroundColor: 'var(--color-message-ok)',
                  color: 'var(--color-on-message-ok)',
                }}
              >
                <div className="flex items-center gap-2">
                  <ColorIcon line={CheckCircleIcon} flat="approval" size={18} colorSize={24} />
                  <h3 className="text-sm font-bold">Kiitos tuestasi!</h3>
                </div>
                <p className="text-xs leading-relaxed">
                  {formattedSince
                    ? `Tukijaedut ovat käytössäsi pysyvästi (${formattedSince} alkaen).`
                    : 'Kaikki tukijaedut ovat käytössäsi tässä pelissä.'}
                </p>
                {onOpenSync && (
                  <button
                    type="button"
                    onClick={onOpenSync}
                    className="w-full flex items-center justify-center gap-1.5 py-2 phone-side:min-[640px]:py-1.5 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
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
                className="p-3 phone-side:min-[640px]:p-2 rounded-xl flex flex-col gap-2.5 phone-side:min-[640px]:gap-1.5"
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
                ) : checkingPayment ? (
                  <div
                    data-testid="supporter-checking-payment"
                    role="status"
                    className="flex flex-col gap-1"
                  >
                    <h3
                      className="text-sm font-bold"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Tarkistetaan maksua...
                    </h3>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Jos maksu valmistui juuri, sen päivittyminen voi kestää hetken.
                    </p>
                  </div>
                ) : demoToken ? (
                  <div data-testid="supporter-demo-confirm" className="flex flex-col gap-2.5">
                    <div className="flex flex-col gap-1">
                      <h3
                        className="text-sm font-bold"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        Esikatselumaksu (staging)
                      </h3>
                      <p
                        className="text-xs leading-relaxed"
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
                        onClick={handleCancelDemo}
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
                  <div data-testid="supporter-coming-soon" className="flex flex-col gap-1">
                    <h3
                      className="text-sm font-bold"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Tulossa pian
                    </h3>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      Maksutavan käyttöönotto on vielä kesken. Kaikki yllä olevat edut avautuvat
                      heti, kun maksaminen julkaistaan.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 phone-side:min-[640px]:gap-1.5">
                    <p
                      className="text-xs leading-relaxed phone-side:min-[640px]:leading-snug"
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
                      className="w-full py-2.5 phone-side:min-[640px]:py-2 px-3 rounded-lg border-none text-xs font-semibold cursor-pointer disabled:opacity-60 transition-opacity hover:opacity-90 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
                      style={{
                        backgroundColor: 'var(--color-action)',
                        color: 'var(--color-on-action)',
                      }}
                    >
                      {isBusy ? 'Avataan maksua...' : 'Avaa tukijaedut'}
                    </button>
                  </div>
                )}

                {isOnline && demoTokenMissing && !demoToken && !checkingPayment && !error && (
                  <p
                    data-testid="supporter-demo-missing-notice"
                    role="alert"
                    className="text-xs font-medium"
                    style={{ color: 'var(--color-error)' }}
                  >
                    Vahvistuslinkistä puuttuu tunniste. Aloita maksu uudelleen.
                  </p>
                )}

                {isOnline && error && (
                  <p
                    role="alert"
                    className="text-xs font-medium"
                    style={{ color: 'var(--color-error)' }}
                  >
                    {error}
                  </p>
                )}
              </div>
            )}

            <div
              className="p-2.5 phone-side:min-[640px]:p-2 rounded-xl flex flex-col gap-1.5"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              {!unlocked && onOpenSync && (
                <button
                  type="button"
                  onClick={onOpenSync}
                  className="w-full flex items-center justify-center gap-1.5 py-2 phone-side:min-[640px]:py-1.5 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--color-raised)',
                    borderColor: 'var(--color-outline)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <ColorIcon
                    line={LinkIcon}
                    flat="multiple-devices"
                    size={13}
                    colorSize={19}
                    style={{ color: 'var(--color-icon)' }}
                  />
                  <span>Oletko jo tukija? Synkronoi laite</span>
                </button>
              )}

              {onOpenSupport && (
                <button
                  type="button"
                  data-testid="supporter-open-support-button"
                  onClick={onOpenSupport}
                  className="w-full flex items-center justify-center gap-1.5 py-2 phone-side:min-[640px]:py-1.5 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--color-raised)',
                    borderColor: 'var(--color-outline)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <ColorIcon
                    line={HelpCircleIcon}
                    flat="support"
                    size={14}
                    colorSize={20}
                    style={{ color: 'var(--color-icon)' }}
                  />
                  <span>Kysyttävää? Ota yhteyttä</span>
                </button>
              )}
            </div>
          </>
        }
      />
    </ModalShell>
  );
}
