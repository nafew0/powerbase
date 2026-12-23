// Copied from src/game/moments.ts by scripts/sync-game.mjs. Change it there.
import { ACHIEVEMENTS, CHECKLIST_STEPS, type AchievementKey, type ChecklistStep, type WaitingReward, type WeeklyResultRow } from './contract.ts';
import { ACHIEVEMENT_COPY, CHECKLIST_COPY, weekLabel } from './copy.ts';
import type { Milestone, OverlayEvent, RewardEvent } from './types.ts';

// Turns what the points engine sent into what the member sees. No React and no
// timers in here, so the rules of docs/DESIGN.md §7.1 can be tested on their own.

/** Rewards older than this were earned while no screen was open. */
const AWAY_SECONDS = 20;

// The most special badge leads; the others stand beside it.
const BADGE_ORDER: AchievementKey[] = [
    'weekly_gold', 'streak_30', 'weekly_silver', 'streak_14', 'checklist_complete', 'week_one_target', 'streak_7', 'weekly_bronze',
];
// The same deed told twice: the first post is also the intro step.
const SAME_DEED: Partial<Record<AchievementKey, ChecklistStep>> = { first_post: 'intro_post', first_saved_contact: 'first_saved_contact' };

function isStep(key: string): key is ChecklistStep {
    return (CHECKLIST_STEPS as readonly string[]).includes(key);
}

function milestones(rewards: WaitingReward[], stepsDone: number): Milestone[] {
    const steps = new Set(rewards.filter(r => r.kind === 'step' && isStep(r.key)).map(r => r.key as ChecklistStep));
    const progress = `Welcome checklist, ${Math.min(stepsDone, 6)} of 6`;
    const list: Milestone[] = [];
    for (const reward of rewards) {
        if (reward.kind === 'milestone') list.push({ title: reward.key, detail: reward.details.detail, icon: 'star' });
        if (reward.kind !== 'achievement' || ACHIEVEMENTS[reward.key as AchievementKey]?.tier !== 3) continue;
        const key = reward.key as AchievementKey;
        const twin = SAME_DEED[key];
        const both = twin && steps.delete(twin);
        list.push({ title: ACHIEVEMENT_COPY[key].title, detail: both ? progress : ACHIEVEMENT_COPY[key].detail, icon: both ? 'tick' : 'star' });
    }
    for (const step of CHECKLIST_STEPS) if (steps.has(step)) list.push({ title: CHECKLIST_COPY[step], detail: progress, icon: 'tick' });
    return list;
}

function badgeDetail({ key, details }: WaitingReward): string {
    if (details.week && details.rank && details.points) {
        return `You finished #${details.rank} with ${details.points} points, ${weekLabel(details.week)}.`;
    }
    return ACHIEVEMENT_COPY[key as AchievementKey].detail;
}

/**
 * Everything taken in one claim is one moment: one flight of coins, one flame, one
 * list of milestones, one badge screen. They play in this order.
 */
export function toEvents(rewards: WaitingReward[], stepsDone: number): RewardEvent[] {
    const events: RewardEvent[] = [];
    const away = rewards.length > 0 && rewards.every(r => r.age > AWAY_SECONDS);

    const points = rewards.filter(r => r.kind === 'points').reduce((sum, r) => sum + r.points, 0);
    if (points > 0) events.push({ tier: 1, points, counted: true });

    const day = Math.max(0, ...rewards.filter(r => r.kind === 'streak').map(r => Number(r.details.day) || 0));
    if (day > 0) {
        const fromPost = rewards.filter(r => r.key === 'post_created' || r.key === 'streak_bonus').reduce((sum, r) => sum + r.points, 0);
        events.push({ tier: 2, streakDay: day, points: fromPost || undefined });
    }

    const [first, ...more] = milestones(rewards, stepsDone);
    if (first) events.push({ tier: 3, ...first, more: more.length ? more : undefined, away });

    const badges = rewards
        .filter(r => r.kind === 'achievement' && ACHIEVEMENTS[r.key as AchievementKey]?.tier === 4)
        .sort((a, b) => BADGE_ORDER.indexOf(a.key as AchievementKey) - BADGE_ORDER.indexOf(b.key as AchievementKey)
            || (b.details.week ?? '').localeCompare(a.details.week ?? ''));
    if (badges[0]) {
        const lead = ACHIEVEMENT_COPY[badges[0].key as AchievementKey];
        // Weeks away can bring the same badge more than once: "Silver badge ×2".
        const others = badges.slice(1).map(({ key }) => key as AchievementKey);
        const also = [...new Set(others)].map(key => {
            const count = others.filter(other => other === key).length;
            const { badge, title } = ACHIEVEMENT_COPY[key];
            return { badge, title: count > 1 ? `${title} ×${count}` : title };
        });
        events.push({ tier: 4, badge: lead.badge, title: lead.title, detail: badgeDetail(badges[0]), also: also.length ? also : undefined, away });
    }
    return events;
}

/** The Monday ceremony from `weekly_results()`; null when nobody had points. */
export function toCeremony(rows: WeeklyResultRow[], competes: boolean): Extract<RewardEvent, { tier: 5 }> | null {
    const top = rows.filter(row => row.rank <= 5);
    if (!top.length) return null;
    const mine = rows.find(row => row.is_me);
    return {
        tier: 5,
        weekLabel: weekLabel(top[0].week),
        podium: top.map(row => ({ rank: row.rank, name: row.display_name, points: row.points, avatarUrl: row.avatar_url })),
        me: mine && { rank: mine.rank, points: mine.points, badge: mine.badge ?? undefined },
        satOut: competes && !mine,
    };
}

/** The podium comes before the badge it explains, so the badge does not spoil it. */
export function withCeremony(events: RewardEvent[], ceremony: RewardEvent | null): RewardEvent[] {
    if (!ceremony) return events;
    const at = events.findIndex(isOverlay);
    return at < 0 ? [...events, ceremony] : [...events.slice(0, at), ceremony, ...events.slice(at)];
}

export function isOverlay(event: RewardEvent): event is OverlayEvent {
    return event.tier >= 4;
}

/**
 * Adds events to the ones that still wait. Small rewards join a waiting one of the
 * same kind and go before full-screen ones; full-screen ones wait in line, one by one.
 */
export function enqueue(waiting: RewardEvent[], incoming: RewardEvent[]): RewardEvent[] {
    let small: RewardEvent[] = waiting.filter(event => !isOverlay(event));
    const large = waiting.filter(isOverlay);
    for (const event of incoming) {
        if (isOverlay(event)) {
            const again = event.tier === 5 && large.some(other => other.tier === 5 && other.weekLabel === event.weekLabel);
            if (!again) large.push(event);
            continue;
        }
        const same = small.find(other => other.tier === event.tier && !(other.tier === 1 && event.tier === 1 && other.counted !== event.counted));
        if (!same) small.push(event);
        else small = small.map(other => (other === same ? merge(same, event) : other));
    }
    return [...small.sort((a, b) => a.tier - b.tier), ...large];
}

function merge(a: RewardEvent, b: RewardEvent): RewardEvent {
    if (a.tier === 1 && b.tier === 1) return { ...a, points: a.points + b.points, origin: b.origin ?? a.origin };
    if (a.tier === 2 && b.tier === 2) return b.streakDay >= a.streakDay ? b : a;
    if (a.tier === 3 && b.tier === 3) {
        const { title, detail, icon } = b;
        return { ...a, more: [...(a.more ?? []), { title, detail, icon }, ...(b.more ?? [])], away: a.away && b.away };
    }
    return b;
}
