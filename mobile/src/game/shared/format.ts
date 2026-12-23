// Copied from src/features/points/format.ts by scripts/sync-game.mjs. Change it there.
// Points are counted by the New York day, so point times are shown in that zone.
const ZONE = 'America/New_York';

export function easternTime(value: string): string {
    return new Date(value).toLocaleString('en-US', { timeZone: ZONE, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function easternDate(value: string | Date): string {
    return new Date(value).toLocaleDateString('en-US', { timeZone: ZONE, month: 'short', day: 'numeric' });
}

export function signed(points: number): string {
    return points > 0 ? `+${points}` : points < 0 ? `−${Math.abs(points)}` : '0';
}

export function plural(count: number, word: string): string {
    return `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;
}
