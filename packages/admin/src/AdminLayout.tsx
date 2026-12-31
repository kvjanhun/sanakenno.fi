import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getHelsinkiDateString } from '@sanakenno/shared';
import { adminGetHealth } from './api/admin-client.js';
import {
  AdminAlert,
  SegmentedControl,
  adminButtonClass,
  adminButtonStyle,
} from './AdminPrimitives.js';
import { BlockedWords } from './BlockedWords.js';
import { CombinationsBrowser } from './CombinationsBrowser.js';
import { LoginPage } from './LoginPage.js';
import { QuickGames } from './QuickGames.js';
import { QuickStats } from './QuickStats.js';
import { PuzzleEditor } from './PuzzleEditor.js';
import { Schedule } from './Schedule.js';
import { Stats } from './Stats.js';
import { SuggestionPanel } from './SuggestionPanel.js';
import { SuggestionRejections } from './SuggestionRejections.js';
import { useAdminStore } from './useAdminStore.js';
import { WordData } from './WordData.js';

type Tab =
  | 'editor'
  | 'suggestions'
  | 'schedule'
  | 'blocked'
  | 'combinations'
  | 'rejected'
  | 'analytics'
  | 'worddata';

const ADMIN_TABS = [
  { id: 'editor', label: 'Puzzlet' },
  { id: 'suggestions', label: 'Ehdotukset' },
  { id: 'schedule', label: 'Aikataulu' },
  { id: 'blocked', label: 'Estetyt sanat' },
  { id: 'combinations', label: 'Yhdistelmät' },
  { id: 'rejected', label: 'Hylätyt' },
  { id: 'analytics', label: 'Tilastot' },
  { id: 'worddata', label: 'Sanadata' },
] as const satisfies readonly { id: Tab; label: string }[];

/** The tabs of Pikakenno. It shares the blocked words and the word review with Sanakenno. */
const QUICK_GAME_TABS = [
  { id: 'schedule', label: 'Kalenteri' },
  { id: 'blocked', label: 'Estetyt sanat' },
  { id: 'analytics', label: 'Tilastot' },
  { id: 'worddata', label: 'Sanadata' },
] as const satisfies readonly { id: Tab; label: string }[];

type Game = 'sanakenno' | 'pikakenno';

const GAME_OPTIONS = [
  { value: 'sanakenno', label: 'Sanakenno' },
  { value: 'pikakenno', label: 'Pikakenno' },
] as const satisfies readonly { value: Game; label: string }[];

const GAME_STORAGE_KEY = 'sanakenno_admin_game';
const TAB_STORAGE_KEY = 'sanakenno_admin_tab';

function readStoredGame(): Game {
  try {
    return window.sessionStorage.getItem(GAME_STORAGE_KEY) === 'pikakenno'
      ? 'pikakenno'
      : 'sanakenno';
  } catch {
    return 'sanakenno';
  }
}

function readStoredTab(): Tab {
  try {
    const stored = window.sessionStorage.getItem(TAB_STORAGE_KEY);
    return ADMIN_TABS.find((item) => item.id === stored)?.id ?? 'editor';
  } catch {
    return 'editor';
  }
}

export interface AdminLayoutProps {
  themeToggle?: ReactNode;
}

export function AdminLayout({ themeToggle }: AdminLayoutProps = {}): React.JSX.Element {
  const [game, setGame] = useState<Game>(readStoredGame);
  const [storedTab, setTab] = useState<Tab>(readStoredTab);
  const isQuickGame = game === 'pikakenno';
  const tabs = isQuickGame ? QUICK_GAME_TABS : ADMIN_TABS;
  const tab = tabs.some((item) => item.id === storedTab) ? storedTab : tabs[0].id;
  const [editorSlot, setEditorSlot] = useState<number | null>(null);
  const [prefillLetters, setPrefillLetters] = useState<string | null>(null);
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated);
  const isLoading = useAdminStore((s) => s.isLoading);
  const username = useAdminStore((s) => s.username);
  const csrfToken = useAdminStore((s) => s.csrfToken);
  const logout = useAdminStore((s) => s.logout);
  const error = useAdminStore((s) => s.error);
  const checkSession = useAdminStore((s) => s.checkSession);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(TAB_STORAGE_KEY, tab);
      window.sessionStorage.setItem(GAME_STORAGE_KEY, game);
    } catch {
      // Without storage the tab is simply not kept over a reload.
    }
  }, [tab, game]);

  // Opening a game from the schedule or a suggestion passes a slot; every other tab change drops it.
  const changeTab = (next: Tab, slot: number | null = null) => {
    setEditorSlot(slot);
    setTab(next);
  };

  const healthQuery = useQuery({
    queryKey: ['health'],
    enabled: isAuthenticated,
    staleTime: 60_000,
    queryFn: () => adminGetHealth(),
  });

  const daysRemaining = healthQuery.data?.days_remaining ?? null;
  const wrapDateStr = (() => {
    if (daysRemaining === null) return null;
    const base = new Date(`${getHelsinkiDateString()}T12:00:00Z`);
    base.setUTCDate(base.getUTCDate() + daysRemaining);
    return base.toISOString().slice(0, 10);
  })();
  const isHeadroomLow = daysRemaining !== null && daysRemaining <= 45;
  const isHeadroomCritical = daysRemaining !== null && daysRemaining <= 14;

  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4 text-sm font-medium select-text"
        style={{ backgroundColor: 'var(--color-bg-primary)', color: 'var(--color-text-secondary)' }}
      >
        Tarkistetaan istuntoa...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div
      className="min-h-screen select-text"
      style={{ backgroundColor: 'var(--color-bg-primary)', color: 'var(--color-text-primary)' }}
    >
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="text-lg font-semibold tracking-tight whitespace-nowrap"
                style={{ fontFamily: 'var(--font-game)', color: 'var(--color-text-primary)' }}
              >
                Sanakenno
                <span style={{ color: 'var(--color-accent)', fontWeight: 800 }}>.</span>
                <span style={{ fontWeight: 300 }}>fi</span>
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-accent) 14%, transparent)',
                  color: 'var(--color-accent)',
                }}
              >
                Admin
              </span>
              {daysRemaining !== null && (
                <span
                  className="hidden sm:inline px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap"
                  style={{
                    backgroundColor: isHeadroomCritical
                      ? 'color-mix(in srgb, var(--color-error) 14%, transparent)'
                      : isHeadroomLow
                        ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)'
                        : 'var(--color-bg-secondary)',
                    color: isHeadroomCritical
                      ? 'var(--color-error)'
                      : isHeadroomLow
                        ? 'var(--color-accent)'
                        : 'var(--color-text-secondary)',
                  }}
                >
                  {daysRemaining} pv kierrossa
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {username && (
                <span
                  className="hidden sm:inline text-xs font-medium mr-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {username}
                </span>
              )}
              {themeToggle}
              <a
                href="#/"
                className={`${adminButtonClass('sm')} no-underline`}
                style={adminButtonStyle('secondary', 'secondary')}
              >
                Peliin
              </a>
              <button
                type="button"
                onClick={() => void logout()}
                className={adminButtonClass('sm')}
                style={adminButtonStyle('danger')}
              >
                Kirjaudu ulos
              </button>
            </div>
          </div>

          <nav aria-label="Ylläpidon osiot" className="pb-3 space-y-2">
            <SegmentedControl
              ariaLabel="Peli"
              value={game}
              options={GAME_OPTIONS}
              onChange={setGame}
            />
            <div
              role="tablist"
              className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--color-bg-secondary)',
                borderColor: 'var(--color-border)',
              }}
            >
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => changeTab(item.id)}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-none transition-all"
                    style={{
                      backgroundColor: active ? 'var(--color-accent)' : 'transparent',
                      color: active ? 'var(--color-on-accent)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        {error && (
          <AdminAlert variant="error" role="alert">
            {error}
          </AdminAlert>
        )}
        {isHeadroomLow && !isQuickGame && (
          <AdminAlert variant={isHeadroomCritical ? 'error' : 'warning'} role="alert">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Kierto päättyy {daysRemaining} pv kuluttua
                {wrapDateStr ? ` (${wrapDateStr})` : ''}. Lisää uusia pelejä ajoissa.
              </span>
              {tab !== 'suggestions' && (
                <button
                  type="button"
                  onClick={() => changeTab('suggestions')}
                  className={adminButtonClass('sm')}
                  style={adminButtonStyle('primary')}
                >
                  Lisää pelejä
                </button>
              )}
            </div>
          </AdminAlert>
        )}
        {tab === 'editor' && (
          <PuzzleEditor
            initialSlot={editorSlot}
            prefillLetters={prefillLetters}
            onPrefillConsumed={() => setPrefillLetters(null)}
          />
        )}
        {tab === 'suggestions' && (
          <SuggestionPanel csrfToken={csrfToken} onOpenSlot={(slot) => changeTab('editor', slot)} />
        )}
        {tab === 'schedule' &&
          (isQuickGame ? (
            <QuickGames csrfToken={csrfToken} />
          ) : (
            <Schedule onOpenSlot={(slot) => changeTab('editor', slot)} />
          ))}
        {tab === 'blocked' && <BlockedWords />}
        {tab === 'combinations' && (
          <CombinationsBrowser
            csrfToken={csrfToken}
            onSelectLetters={(letters) => {
              setPrefillLetters(letters);
              changeTab('editor');
            }}
          />
        )}
        {tab === 'rejected' && <SuggestionRejections csrfToken={csrfToken} />}
        {tab === 'analytics' && (isQuickGame ? <QuickStats /> : <Stats csrfToken={csrfToken} />)}
        {tab === 'worddata' && <WordData csrfToken={csrfToken} />}
      </main>
    </div>
  );
}
