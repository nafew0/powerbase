import type { BadgeKind } from '@/ui/Badge';
import type { ScreenPoint } from './confetti';

export type { ScreenPoint };

export interface PodiumEntry {
    rank: number;
    name: string;
    points: number;
    avatarUrl?: string | null;
}

/** One reward moment. Tiers follow docs/DESIGN.md §7.1. */
export type RewardEvent =
    /** Tier 1, tick: points earned. Several within half a second merge. */
    | { tier: 1; points: number; origin?: ScreenPoint }
    /** Tier 2, streak: the streak grew today. */
    | { tier: 2; streakDay: number; points?: number }
    /** Tier 3, milestone: a checklist step, a first, an unlock. */
    | { tier: 3; title: string; detail?: string; origin?: ScreenPoint }
    /** Tier 4, achievement: full-screen badge reveal. */
    | { tier: 4; badge: BadgeKind; title: string; detail?: string }
    /** Tier 5, ceremony: the weekly results, once per week. */
    | {
          tier: 5;
          weekLabel: string;
          podium: PodiumEntry[];
          me?: { rank: number; points: number; badge?: BadgeKind };
      };

export type OverlayEvent = Extract<RewardEvent, { tier: 4 }> | Extract<RewardEvent, { tier: 5 }>;
