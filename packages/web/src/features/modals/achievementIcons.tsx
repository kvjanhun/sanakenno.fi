import type { ComponentType } from 'react';
import type { AchievementTierKey } from '@sanakenno/shared';
import { BookOpen, Crown, Feather, Flame, Puzzle, Ruler, Timer, Trophy } from 'lucide-react';
import { RepeatIcon, SparklesIcon, type IconProps } from '../gameplay/icons.js';
import { ColorIcon, type FlatIconName } from '../theme/ColorIcon.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';

export function FlameIcon(props: IconProps): React.JSX.Element {
  return <Flame size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function BookOpenIcon(props: IconProps): React.JSX.Element {
  return <BookOpen size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function RulerIcon(props: IconProps): React.JSX.Element {
  return <Ruler size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function CrownIcon(props: IconProps): React.JSX.Element {
  return <Crown size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function FeatherIcon(props: IconProps): React.JSX.Element {
  return <Feather size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function TrophyIcon(props: IconProps): React.JSX.Element {
  return <Trophy size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function PuzzleIcon(props: IconProps): React.JSX.Element {
  return <Puzzle size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

export function TimerIcon(props: IconProps): React.JSX.Element {
  return <Timer size={20} strokeWidth={2.2} aria-hidden="true" {...props} />;
}

interface AchievementIconPair {
  line: ComponentType<IconProps>;
  flat: FlatIconName;
}

const ACHIEVEMENT_ICONS: Record<string, AchievementIconPair> = {
  streak: { line: FlameIcon, flat: 'planner' },
  total_words: { line: BookOpenIcon, flat: 'alphabetical-sorting-az' },
  pangrams: { line: SparklesIcon, flat: 'flash-on' },
  long_word: { line: RulerIcon, flat: 'ruler' },
  full_board: { line: CrownIcon, flat: 'approval' },
  unassisted_master: { line: FeatherIcon, flat: 'diploma-2' },
  extra_words: { line: SparklesIcon, flat: 'sparkles' },
  quick_streak: { line: FlameIcon, flat: 'planner' },
  quick_words: { line: BookOpenIcon, flat: 'alphabetical-sorting-az' },
  quick_pangrams: { line: SparklesIcon, flat: 'flash-on' },
  quick_full: { line: CrownIcon, flat: 'approval' },
  quick_time: { line: TimerIcon, flat: 'clock' },
  quick_tries: { line: RepeatIcon, flat: 'keyboard' },
  quick_extra_words: { line: SparklesIcon, flat: 'sparkles' },
};
const FALLBACK_ICON: AchievementIconPair = { line: TrophyIcon, flat: 'rating' };

/** Resolve the semantic CSS custom property token for an achievement tier key. */
export function getTierToken(key: AchievementTierKey): string {
  switch (key) {
    case 'bronze':
      return 'var(--color-tier-bronze)';
    case 'silver':
      return 'var(--color-tier-silver)';
    case 'gold':
      return 'var(--color-tier-gold)';
    case 'diamond':
      return 'var(--color-tier-diamond)';
    case 'master':
      return 'var(--color-tier-master)';
  }
}

/** Text-colour variant of {@link getTierToken}; keeps small tier labels readable. */
export function getTierTextToken(key: AchievementTierKey): string {
  return getTierToken(key).replace(/\)$/, '-text)');
}

/**
 * Achievement category icon. Line icons sit in a hexagonal medallion in the tier color. Color icons
 * have no frame and are grayscale until the first tier.
 */
export function HexagonMedallion({
  id,
  tierToken,
  isActivated = true,
  size = 40,
}: {
  id: string;
  tierToken?: string;
  isActivated?: boolean;
  size?: number;
}): React.JSX.Element {
  const inColor = useColorIcons();
  const { line, flat } = ACHIEVEMENT_ICONS[id] ?? FALLBACK_ICON;
  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {!inColor && (
        <svg
          viewBox="0 0 40 40"
          className="absolute inset-0 w-full h-full transition-all duration-300"
          fill="none"
        >
          <polygon
            points="20,2 36,11 36,29 20,38 4,29 4,11"
            stroke={isActivated && tierToken ? tierToken : 'var(--color-border)'}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            style={{
              strokeWidth: isActivated ? 'var(--border-width-strong)' : 'var(--border-width)',
            }}
            fill={
              isActivated && tierToken
                ? `color-mix(in srgb, ${tierToken} 18%, var(--color-bg-primary))`
                : 'var(--color-bg-primary)'
            }
          />
        </svg>
      )}
      <div
        className="relative z-10 transition-colors duration-300"
        style={{
          color: isActivated && tierToken ? tierToken : 'var(--color-text-tertiary)',
        }}
      >
        <ColorIcon
          line={line}
          flat={flat}
          size={Math.round(size * 0.5)}
          colorSize={Math.round(size * 0.9)}
          strokeWidth={isActivated ? 2.4 : 2}
          muted={!isActivated}
        />
      </div>
    </div>
  );
}
