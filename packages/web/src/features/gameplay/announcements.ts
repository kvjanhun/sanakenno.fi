import {
  ACHIEVEMENT_DEFINITIONS,
  EXTRA_WORDS_ACHIEVEMENT,
  QUICK_ACHIEVEMENT_DEFINITIONS,
  QUICK_EXTRA_WORDS_ACHIEVEMENT,
  type AchievementDefinition,
  type AchievementId,
  type AchievementTier,
  type AchievementTierKey,
  type AchievementTierName,
  type NoHintMilestone,
  type ThemeId,
  formatFinnishNumber,
} from '@sanakenno/shared';
import type { CelebrationOverlayType } from './Celebration.js';

export type AnnouncementKind = 'gameplay' | 'achievement';

export type AnnouncementCategory =
  'letter_cleared' | 'bonus_words_cleared' | 'achievement_unlocked' | 'no_hint_milestone';

interface GameplayAnnouncementBase {
  id: string;
  kind: 'gameplay';
  title: string;
  subtitle?: string;
  badgeText?: string;
  metaPill?: string;
}

export interface LetterClearedAnnouncement extends GameplayAnnouncementBase {
  category: 'letter_cleared';
}

export interface BonusWordsClearedAnnouncement extends GameplayAnnouncementBase {
  category: 'bonus_words_cleared';
}

export interface NoHintMilestoneAnnouncement extends GameplayAnnouncementBase {
  category: 'no_hint_milestone';
  milestonePct: NoHintMilestone['pct'];
}

export type GameplayAnnouncement =
  LetterClearedAnnouncement | BonusWordsClearedAnnouncement | NoHintMilestoneAnnouncement;

export interface AchievementAnnouncement {
  id: string;
  kind: 'achievement';
  category: 'achievement_unlocked';
  achievementId: AchievementId;
  title: string;
  subtitle: string;
  /** Shown in bold after the subtitle. */
  amount?: string;
  tierKey: AchievementTierKey;
  tierName: AchievementTierName;
}

export type Announcement = GameplayAnnouncement | AchievementAnnouncement;

export type AnnouncementInput =
  | Omit<LetterClearedAnnouncement, 'id'>
  | Omit<BonusWordsClearedAnnouncement, 'id'>
  | Omit<NoHintMilestoneAnnouncement, 'id'>
  | Omit<AchievementAnnouncement, 'id'>;

export const DEFAULT_GAMEPLAY_ANNOUNCEMENT_MS = 3200;
export const DEFAULT_ACHIEVEMENT_ANNOUNCEMENT_MS = 4500;

declare global {
  interface Window {
    sanakennoAnnounce?: (type?: string, ...args: unknown[]) => AnnouncementInput;
    sanakennoShowHintNudge?: () => void;
    sanakennoCelebrate?: (type?: CelebrationOverlayType, palette?: ThemeId) => void;
  }
}

/** Target with its unit; a single "kerta" takes the Finnish nominative singular. */
export function formatAchievementAmount(target: number, unit?: string): string {
  if (target === 1 && unit === 'kertaa') return '1 kerta';
  const unitSuffix = unit ? ` ${unit}` : '';
  return `${formatFinnishNumber(target)}${unitSuffix}`;
}

/** The announcement of the tier that an achievement has just reached. */
export function achievementUnlocked(
  { id, title, unit }: Pick<AchievementDefinition, 'id' | 'title' | 'unit'>,
  tier: AchievementTier,
): Omit<AchievementAnnouncement, 'id'> {
  return {
    kind: 'achievement',
    category: 'achievement_unlocked',
    achievementId: id,
    title,
    subtitle: 'Uusi saavutus',
    amount: formatAchievementAmount(tier.target, unit),
    tierKey: tier.key,
    tierName: tier.name,
  };
}

function findAchievementDef(idArg: unknown): AchievementDefinition {
  if (typeof idArg === 'string') {
    const match = [
      ...ACHIEVEMENT_DEFINITIONS,
      ...QUICK_ACHIEVEMENT_DEFINITIONS,
      EXTRA_WORDS_ACHIEVEMENT,
      QUICK_EXTRA_WORDS_ACHIEVEMENT,
    ].find((d) => d.id === idArg);
    if (match) return match;
  }
  return ACHIEVEMENT_DEFINITIONS[1]!; // Sanasampo default
}

function findTier(def: AchievementDefinition, tierArg: unknown): AchievementTier {
  if (typeof tierArg === 'string') {
    const normalized = tierArg.toLowerCase();
    const match = def.tiers.find(
      (t) => t.key === normalized || t.name.toLowerCase() === normalized,
    );
    if (match) return match;
  } else if (typeof tierArg === 'number') {
    const match = def.tiers.find((t) => t.level === tierArg);
    if (match) return match;
  }
  return def.tiers[0]!;
}

/** Build and enqueue a preview announcement from the DevTools console helper. */
export function triggerConsoleAnnouncement(
  enqueue: (item: AnnouncementInput) => void,
  type: string = 'letter',
  ...args: unknown[]
): AnnouncementInput {
  const kindKey = type.toLowerCase();
  let item: AnnouncementInput;

  if (kindKey === 'achievement' || kindKey === 'unlock') {
    const def = findAchievementDef(args[0] ?? 'total_words');
    const tier = findTier(def, args[1] ?? 'gold');
    item = achievementUnlocked(def, tier);
  } else if (kindKey === 'milestone') {
    const pct = Number(args[0]) === 25 ? 25 : 50;
    const title = pct === 25 ? 'Omin avuin' : 'Avuitta taitava';
    item = {
      kind: 'gameplay',
      category: 'no_hint_milestone',
      milestonePct: pct,
      badgeText: `${pct} %`,
      title,
      subtitle: `${pct} % pisteistä ilman apuja!`,
      metaPill: `${pct} %`,
    };
  } else {
    const letter =
      typeof args[0] === 'string' && args[0].trim() ? args[0].trim().toUpperCase() : 'K';
    const count = typeof args[1] === 'number' && args[1] > 0 ? args[1] : 7;
    item = {
      kind: 'gameplay',
      category: 'letter_cleared',
      badgeText: letter,
      title: `Kaikki ${letter}-alkuiset sanat löydetty!`,
      metaPill: `${count}/${count}`,
    };
  }

  enqueue(item);
  return item;
}
