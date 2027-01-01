import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import type { ThemePreference } from '@sanakenno/shared';
import {
  LinkIcon,
  MonitorIcon,
  MoonIcon,
  SmartphoneIcon,
  SunIcon,
  type IconProps,
} from '../gameplay/icons.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { ModeIcon } from '../theme/ModeIcon.js';
import { ColorChoices } from '../theme/ThemeSelector.js';
import { useColorIcons, useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { RANK_THEME_ID, usePaletteStore } from '../theme/usePaletteStore.js';
import { useThemePreferenceStore } from '../theme/useThemePreferenceStore.js';
import { isInstalledApp } from '../quick-game/start-game.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { ControlLayoutChoices } from './ControlLayoutChoices.js';
import { ModalShell } from './ModalShell.js';
import { NextPuzzleCountdown } from './NextPuzzleCountdown.js';
import { SettingsFooterCard } from './SettingsFooterCard.js';
import { SettingSwitch } from './SettingSwitch.js';
import { SideBySide } from './SideBySide.js';
import { StartGameChoice } from './StartGameChoice.js';

export interface SettingsModalProps {
  show: boolean;
  onClose: () => void;
  onOpenSync?: () => void;
  onOpenVersionHistory?: () => void;
  onOpenSupporter?: () => void;
  onOpenSupport?: () => void;
  supporterUnlocked?: boolean;
  sessionCount?: number;
  syncSlot?: ReactNode;
  /** Whether Pikakenno is open to players, which offers the choice of the game that opens first. */
  quickGameOpen?: boolean;
  /** Opened in Pikakenno, whose keys have settings of their own. */
  inQuickGame?: boolean;
}

const THEME_CHOICES: readonly {
  id: ThemePreference;
  label: string;
  icon: ComponentType<IconProps>;
}[] = [
  { id: 'system', label: 'Automaattinen', icon: MonitorIcon },
  { id: 'light', label: 'Vaalea', icon: SunIcon },
  { id: 'dark', label: 'Tumma', icon: MoonIcon },
];

/**
 * Render a settings menu modal containing appearance, countdown, sync, and footer links.
 */
export function SettingsModal({
  show,
  onClose,
  onOpenSync,
  onOpenVersionHistory,
  onOpenSupporter,
  onOpenSupport,
  supporterUnlocked = false,
  sessionCount = 1,
  syncSlot,
  quickGameOpen = false,
  inQuickGame = false,
}: SettingsModalProps): React.JSX.Element {
  const themeId = usePaletteStore((s) => s.themeId);
  const setThemeId = usePaletteStore((s) => s.setThemeId);
  const preference = useThemePreferenceStore((s) => s.preference);
  const setPreference = useThemePreferenceStore((s) => s.setPreference);

  const rankBar = useDisplaySettingsStore((s) => s.rankBar);
  const colorIcons = useColorIcons();
  const setColorIcons = useDisplaySettingsStore((s) => s.setColorIcons);
  const setRankBar = useDisplaySettingsStore((s) => s.setRankBar);

  const lastSecondsGlow = useDisplaySettingsStore((s) => s.lastSecondsGlow);
  const setLastSecondsGlow = useDisplaySettingsStore((s) => s.setLastSecondsGlow);

  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);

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

  const cloudStatus: 'offline' | 'ready' | 'active' = !isOnline
    ? 'offline'
    : isLoggedIn
      ? 'active'
      : 'ready';

  useEffect(() => {
    if (!show) return;
    void useAuthStore.getState().refreshSessionCount();
  }, [show]);

  return (
    <ModalShell
      show={show}
      title="Asetukset"
      titleId="settings-modal-title"
      onClose={onClose}
      headerMeta={<NextPuzzleCountdown active={show} />}
    >
      <SideBySide
        gap="gap-4"
        first={
          <>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Ulkoasu
              </h3>

              <div
                className="@container space-y-2 p-2.5 rounded-xl"
                style={{ backgroundColor: 'var(--color-bg-secondary)' }}
              >
                <ColorChoices
                  themeId={themeId}
                  onSelect={setThemeId}
                  onOpenSupporter={onOpenSupporter}
                />

                <div
                  role="radiogroup"
                  aria-label="Teematila"
                  className="grid grid-cols-2 @[17rem]:flex @[17rem]:flex-wrap gap-1.5"
                >
                  {THEME_CHOICES.map((choice) => {
                    const selected = choice.id === preference;
                    const isAuto = choice.id === 'system';
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={choice.label}
                        onClick={() => setPreference(choice.id)}
                        className={`${
                          isAuto
                            ? 'col-span-2 @[17rem]:flex-[1.5_0_auto] px-2'
                            : '@[17rem]:flex-[1_0_auto] px-1.5'
                        } flex items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-transform active:scale-95 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]`}
                        style={{
                          backgroundColor: selected
                            ? 'var(--color-selected)'
                            : 'var(--color-raised)',
                          borderColor: selected
                            ? 'var(--color-selected-border)'
                            : 'var(--color-outline)',
                          boxShadow: selected ? 'var(--shadow-selected)' : undefined,
                          color: selected
                            ? 'var(--color-on-selected)'
                            : 'var(--color-text-primary)',
                        }}
                      >
                        <ModeIcon mode={choice.id} line={choice.icon} />
                        <span>{choice.label}</span>
                      </button>
                    );
                  })}
                </div>

                <SettingSwitch
                  label="Värilliset kuvakkeet"
                  checked={colorIcons}
                  onChange={setColorIcons}
                />

                {themeId !== RANK_THEME_ID && (
                  <SettingSwitch
                    label="Etenemispalkki tason värissä"
                    description="Palkki vaihtaa väriä pelin edetessä."
                    checked={rankBar}
                    onChange={setRankBar}
                  />
                )}

                {inQuickGame && (
                  <SettingSwitch
                    label="Punainen hehku lopussa"
                    description="Kirjaimet hehkuvat Pikakennon viimeiset 5 sekuntia."
                    checked={lastSecondsGlow}
                    onChange={setLastSecondsGlow}
                  />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Pelipainikkeet
              </h3>
              <div
                className="p-2.5 rounded-xl"
                style={{ backgroundColor: 'var(--color-bg-secondary)' }}
              >
                <ControlLayoutChoices inQuickGame={inQuickGame} />
              </div>
            </div>

            {quickGameOpen && isInstalledApp() && <StartGameChoice />}
          </>
        }
        second={
          <>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Synkronointi
              </h3>
              {syncSlot ?? (
                <div
                  className="p-2.5 rounded-xl space-y-2.5"
                  style={{ backgroundColor: 'var(--color-bg-secondary)' }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 flex items-center justify-center shrink-0">
                        {cloudStatus === 'active' ? (
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                          </span>
                        ) : cloudStatus === 'offline' ? (
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                        ) : (
                          <span
                            className="relative inline-flex rounded-full h-2 w-2"
                            style={{ backgroundColor: 'var(--color-text-tertiary)' }}
                          />
                        )}
                      </div>
                      <span
                        className={
                          cloudStatus === 'active'
                            ? 'text-[11px] font-semibold text-emerald-700 dark:text-emerald-400'
                            : cloudStatus === 'offline'
                              ? 'text-[11px] font-semibold text-amber-700 dark:text-amber-400'
                              : 'text-[11px] font-semibold'
                        }
                        style={
                          cloudStatus === 'ready'
                            ? { color: 'var(--color-text-primary)' }
                            : undefined
                        }
                      >
                        {cloudStatus === 'active'
                          ? 'Pilvitallennus aktiivinen'
                          : cloudStatus === 'offline'
                            ? 'Ei yhteyttä — tallennettu tälle laitteelle'
                            : 'Pilvitallennus valmiina'}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-2 text-[11px]"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      <div className="w-4 h-4 flex items-center justify-center shrink-0">
                        <ColorIcon
                          line={SmartphoneIcon}
                          flat="phone-android"
                          size={14}
                          colorSize={19}
                          style={{
                            color:
                              sessionCount > 1 ? 'var(--color-link)' : 'var(--color-text-tertiary)',
                          }}
                        />
                      </div>
                      <span>
                        {sessionCount > 1
                          ? `Synkronoitu (${sessionCount} laitetta)`
                          : 'Käytössä vain tällä laitteella'}
                      </span>
                    </div>
                  </div>

                  <p
                    style={{
                      color: 'var(--color-text-primary)',
                      fontSize: '0.72rem',
                      lineHeight: '1.35',
                    }}
                  >
                    {sessionCount > 1
                      ? 'Pelitilanteesi ja tilastosi synkronoituvat automaattisesti yhdistettyjen laitteidesi välillä.'
                      : 'Pelitilanteesi tallentuu pilveen. Voit synkronoida edistymisesi toiselle laitteelle jakamalla koodin tai linkin.'}
                  </p>

                  <button
                    type="button"
                    onClick={onOpenSync}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg font-semibold text-xs cursor-pointer border-none"
                    style={{
                      backgroundColor: 'var(--color-action)',
                      color: 'var(--color-on-action)',
                    }}
                  >
                    <LinkIcon size={13} />
                    <span>Hallitse synkronointia</span>
                  </button>
                </div>
              )}
            </div>

            <SettingsFooterCard
              supporterUnlocked={supporterUnlocked}
              onOpenSupporter={onOpenSupporter}
              onOpenSupport={onOpenSupport}
              onOpenVersionHistory={onOpenVersionHistory}
            />
          </>
        }
      />
    </ModalShell>
  );
}
