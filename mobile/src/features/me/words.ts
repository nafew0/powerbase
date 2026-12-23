import type { ChecklistStep } from '../../game/shared/contract';

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(n: number): string {
    const tens = n % 100;
    const end = tens > 10 && tens < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
    return `${n}${end}`;
}

/** Where each welcome step is done in the app. The words come from the web (shared/steps.ts). */
export function stepScreen(step: ChecklistStep, welcomePost: string | null): string {
    switch (step) {
        case 'welcome_post_comment': return welcomePost ? `/post/${welcomePost}` : '/';
        case 'basic_listing': return '/edit-profile';
        case 'intro_post': return '/compose';
        case 'three_comments': return '/';
        case 'first_saved_contact': return '/directory';
        case 'read_rules': return '/rules';
    }
}

/** The last seven New York days, oldest first, with what each added up to. */
export function lastSevenDays(rows: { points: number; created_at: string | null }[], now = new Date()): { key: string; label: string; points: number }[] {
    const day = (date: Date) => date.toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' });
    const totals = new Map<string, number>();
    for (const row of rows) if (row.created_at) { const key = day(new Date(row.created_at)); totals.set(key, (totals.get(key) ?? 0) + row.points); }
    return Array.from({ length: 7 }, (_, i) => {
        const date = new Date(now.getTime() - (6 - i) * 86_400_000);
        return { key: day(date), label: date.toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short' }), points: Math.max(0, totals.get(day(date)) ?? 0) };
    });
}
