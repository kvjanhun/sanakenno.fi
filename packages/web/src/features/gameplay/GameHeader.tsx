import type { ComponentType, ReactNode } from 'react';
import { ColorIcon, type FlatIconName } from '../theme/ColorIcon.js';
import { openPath } from '../quick-game/quick-game-route.js';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CalendarIcon,
  SettingsIcon,
  StatsIcon,
  type IconProps,
} from './icons.js';
import { usePhoneLandscape } from './usePhoneLandscape.js';
import { useUiStore } from './useUiStore.js';

const BUTTON_CLASS =
  'h-10 w-10 max-[374px]:w-8 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center';
/** Without a link both sides are as wide, so that the name of the game is in the middle. */
const SIDE_CLASS = 'flex shrink-0 items-center min-w-20 max-[374px]:min-w-16';
const BUTTON_STYLE = { color: 'var(--color-text-primary)' };

function HeaderButton({
  label,
  line,
  flat,
  onClick,
}: {
  label: string;
  line: ComponentType<IconProps>;
  flat: FlatIconName;
  onClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={BUTTON_CLASS}
      style={BUTTON_STYLE}
    >
      <ColorIcon line={line} flat={flat} size={20} colorSize={26} />
    </button>
  );
}

export interface GameHeaderProps {
  /** The link to the other game, when it is open. */
  gameLink?:
    { path: string; label: string; line: ComponentType<IconProps>; flat: FlatIconName } | false;
  /** A bubble that points to the link. */
  tip?: ReactNode;
  onArchive?: () => void;
  onStats?: () => void;
  /** The date of an archived game on screen, or null for today's game. */
  viewingDate: string | null;
  onBackToToday: () => void;
  number: number | undefined;
  /** The name of the game. */
  children: ReactNode;
}

/** The top bar of both games: a link to the other game at the left edge, archive, statistics, rules and settings. */
export function GameHeader({
  gameLink,
  tip,
  onArchive,
  onStats,
  viewingDate,
  onBackToToday,
  number,
  children,
}: GameHeaderProps): React.JSX.Element {
  const landscape = usePhoneLandscape();
  const numberBadge = number !== undefined && (
    <span
      className="ml-3 max-[374px]:ml-1.5"
      style={{ color: 'var(--color-puzzle-number)', fontWeight: 300 }}
    >
      {number}
    </span>
  );
  const isLeftWider = Boolean(gameLink && onArchive && onStats);
  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 border-b"
      style={{
        backgroundColor: 'var(--color-bg-primary)',
        borderColor: 'var(--color-border)',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div
        className={`flex items-center justify-between ${
          landscape ? 'landscape-sides h-11' : 'w-full max-w-[440px] mx-auto h-12 px-3.5 sm:px-4'
        }`}
      >
        <div className={`${SIDE_CLASS} -ml-2.5`}>
          {gameLink && (
            <div className="relative ml-2.5 mr-1 shrink-0 max-[374px]:mr-0.5">
              <a
                href={gameLink.path}
                aria-label={gameLink.label}
                title={gameLink.label}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  openPath(gameLink.path);
                }}
                className="game-link flex h-8 w-8 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--color-bg-secondary)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <ColorIcon line={gameLink.line} flat={gameLink.flat} size={17} colorSize={20} />
              </a>
              {tip}
            </div>
          )}
          {onArchive && (
            <HeaderButton label="Arkisto" line={CalendarIcon} flat="calendar" onClick={onArchive} />
          )}
          {onStats && (
            <HeaderButton label="Tilastot" line={StatsIcon} flat="bar-chart" onClick={onStats} />
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-center">
          {/* With all three buttons the left side is wider by the link, so the same space after the name keeps it in the middle
              when there is room. On a narrow screen that space gives way first. */}
          {isLeftWider && (
            <div aria-hidden="true" className="min-w-2.5 flex-1 max-[374px]:min-w-1" />
          )}
          <div
            className="shrink-0 text-center text-lg max-[374px]:text-base font-semibold whitespace-nowrap"
            style={{ color: 'var(--color-text-primary)' }}
            data-testid="puzzle-header"
          >
            {viewingDate ? (
              <span className="inline-flex min-w-0 items-center justify-center">
                <button
                  type="button"
                  aria-label="Takaisin tähän päivään"
                  onClick={onBackToToday}
                  className="mr-1 h-8 w-8 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
                  style={{ color: 'var(--color-link)' }}
                >
                  <ArrowLeftIcon />
                </button>
                <span className="min-w-0 overflow-hidden text-ellipsis">
                  {new Date(viewingDate + 'T12:00:00').toLocaleDateString('fi-FI', {
                    day: 'numeric',
                    month: 'numeric',
                  })}
                </span>
                {numberBadge}
              </span>
            ) : (
              <>
                {children}
                {numberBadge}
              </>
            )}
          </div>
          {isLeftWider && <div aria-hidden="true" className="min-w-0 flex-[1_1000_36px]" />}
        </div>

        <div className={`${SIDE_CLASS} justify-end -mr-2.5`}>
          <HeaderButton
            label="Peliohjeet"
            line={BookOpenIcon}
            flat="open-book"
            onClick={() => useUiStore.getState().setShowRules(true)}
          />
          <HeaderButton
            label="Asetukset"
            line={SettingsIcon}
            flat="settings"
            onClick={() => useUiStore.getState().setShowSettings(true)}
          />
        </div>
      </div>
    </header>
  );
}
