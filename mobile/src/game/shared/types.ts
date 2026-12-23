// Copied from src/game/types.ts by scripts/sync-game.mjs. Change it there.
import type { BadgeKind } from '@/ui/Badge';
import type { ScreenPoint } from './tables.ts';

export type { ScreenPoint };

export interface PodiumEntry {
    rank: number;
    name: string;
    points: number;
    avatarUrl?: string | null;
}

export interface Milestone {
    title: string;
    detail?: string;
    /** A checklist step draws its tick; anything else shows a star. */
    icon?: 'tick' | 'star';
}

/** One reward moment. Tiers follow docs/DESIGN.md §7.1. `away`: earned while no screen was open. */
export type RewardEvent =
    /** Tier 1, tick: points earned. Several within a second become one. */
    | { tier: 1; points: number; origin?: ScreenPoint; counted?: boolean }
    /** Tier 2, streak: the streak grew today. */
    | { tier: 2; streakDay: number; points?: number }
    /** Tier 3, milestone: a checklist step, a first, an unlock. `more` came at the same time. */
    | ({ tier: 3; origin?: ScreenPoint; more?: Milestone[]; away?: boolean } & Milestone)
    /** Tier 4, achievement: full-screen badge reveal. `also` came at the same time. */
    | { tier: 4; badge: BadgeKind; title: string; detail?: string; also?: Array<{ badge: BadgeKind; title: string }>; away?: boolean }
    /** Tier 5, ceremony: the weekly results, once per week. */
    | {
          tier: 5;
          /** The days of the week, "Dec 14 – 20". */
          weekLabel: string;
          podium: PodiumEntry[];
          me?: { rank: number; points: number; badge?: BadgeKind };
          /** The member competes but had no points that week. */
          satOut?: boolean;
      };

export type OverlayEvent = Extract<RewardEvent, { tier: 4 }> | Extract<RewardEvent, { tier: 5 }>;
