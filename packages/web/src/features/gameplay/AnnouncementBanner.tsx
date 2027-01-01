import { useEffect } from 'react';
import { getTierTextToken, getTierToken, HexagonMedallion } from '../modals/achievementIcons.js';
import { triggerConsoleAnnouncement, type Announcement } from './announcements.js';
import { IconTile } from '../theme/ColorIcon.js';
import { NO_HINT_MEDALS } from '../theme/NoHintMark.js';
import { toneStyle } from '../theme/tone.js';
import { CircleStarIcon, SparklesIcon } from './icons.js';
import { useUiStore } from './useUiStore.js';

function GameplayTile({
  announcement,
  tone,
}: {
  announcement: Extract<Announcement, { kind: 'gameplay' }>;
  tone: string;
}): React.JSX.Element {
  if (announcement.category === 'no_hint_milestone') {
    return (
      <IconTile
        line={CircleStarIcon}
        flat={NO_HINT_MEDALS[announcement.milestonePct]}
        colorSize={30}
        background="var(--color-announcement-tile)"
        color={tone}
        size={17}
        strokeWidth={2.3}
      />
    );
  }
  if (announcement.category === 'bonus_words_cleared') {
    return (
      <IconTile
        line={SparklesIcon}
        flat="sparkles"
        colorSize={30}
        background="var(--color-announcement-tile)"
        color={tone}
        size={17}
        strokeWidth={2.3}
      />
    );
  }
  return (
    <div
      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
      style={{ background: 'var(--color-announcement-tile)', color: tone }}
    >
      <span className="text-sm font-bold leading-none">{announcement.badgeText ?? '★'}</span>
    </div>
  );
}

/**
 * Unified "Sivuraita" gameplay and achievement announcement banner anchored
 * directly beneath RankProgress without shifting HintPanels or Honeycomb.
 */
export function AnnouncementBanner(): React.JSX.Element | null {
  const activeAnnouncement = useUiStore((s) => s.activeAnnouncement);
  const showRanks = useUiStore((s) => s.showRanks);
  const dismissAnnouncement = useUiStore((s) => s.dismissAnnouncement);
  const enqueueAnnouncement = useUiStore((s) => s.enqueueAnnouncement);

  useEffect(() => {
    const announce = (type?: string, ...args: unknown[]) =>
      triggerConsoleAnnouncement(enqueueAnnouncement, type, ...args);
    window.sanakennoAnnounce = announce;
    return () => {
      if (window.sanakennoAnnounce === announce) {
        delete window.sanakennoAnnounce;
      }
    };
  }, [enqueueAnnouncement]);

  if (!activeAnnouncement || showRanks) return null;

  const isAchievement = activeAnnouncement.kind === 'achievement';
  const tone = isAchievement ? getTierToken(activeAnnouncement.tierKey) : 'var(--color-success)';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none"
      style={{
        position: 'absolute',
        top: '100%',
        left: '-12px',
        right: '-12px',
        padding: '0 12px 20px 12px',
        zIndex: 30,
        marginTop: '0.35rem',
        transform: 'translate3d(0, 0, 0)',
      }}
    >
      <button
        key={activeAnnouncement.id}
        type="button"
        data-testid="announcement-banner"
        data-announcement-kind={activeAnnouncement.kind}
        data-announcement-category={activeAnnouncement.category}
        onClick={dismissAnnouncement}
        title="Sulje ilmoitus"
        className="announcement-card pointer-events-auto animate-announcement-in w-full rounded-xl px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer"
        style={toneStyle(tone)}
      >
        {isAchievement ? (
          <HexagonMedallion
            id={activeAnnouncement.achievementId}
            tierToken={tone}
            isActivated
            size={28}
          />
        ) : (
          <GameplayTile announcement={activeAnnouncement} tone={tone} />
        )}

        <div className="min-w-0 flex-1 leading-snug">
          <div
            data-testid="announcement-title"
            className={`text-xs leading-snug ${isAchievement ? 'font-bold' : 'font-semibold'}`}
            style={{ color: 'var(--color-text-primary)' }}
          >
            {activeAnnouncement.title}
          </div>
          {activeAnnouncement.subtitle && (
            <div
              data-testid="announcement-subtitle"
              className="text-xs leading-snug mt-0.5 tabular-nums"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {/* Where only the amount fits on one line, the title and the tier say the rest */}
              <span className={isAchievement ? '@max-[260px]:sr-only' : undefined}>
                {activeAnnouncement.subtitle}
              </span>
              {isAchievement && activeAnnouncement.amount && (
                <>
                  {' '}
                  <strong className="ml-1 @max-[260px]:ml-0">{activeAnnouncement.amount}</strong>
                </>
              )}
            </div>
          )}
        </div>

        {isAchievement ? (
          <span
            data-testid="announcement-tier-pill"
            className="tier-pill shrink-0 text-xs font-bold px-2 py-0.5 rounded-md"
            style={{ color: getTierTextToken(activeAnnouncement.tierKey) }}
          >
            {activeAnnouncement.tierName}
          </span>
        ) : activeAnnouncement.metaPill ? (
          <span
            data-testid="announcement-meta-pill"
            className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-md tabular-nums"
            style={{
              background: 'var(--color-bg-secondary)',
              color: 'var(--color-text-primary)',
            }}
          >
            {activeAnnouncement.metaPill}
          </span>
        ) : null}
      </button>
    </div>
  );
}
