const DAY = 86_400_000;
const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** "Today", "Yesterday", a weekday, then a date. */
export function dayName(iso: string, now = Date.now()): string {
    const days = Math.round((midnight(now) - midnight(Date.parse(iso))) / DAY);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    const date = new Date(iso);
    if (days < 7) return date.toLocaleDateString(undefined, { weekday: 'long' });
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}

export const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Beside a chat in the list: the time today, the day after that. */
export function chatTime(iso: string, now = Date.now()): string {
    const name = dayName(iso, now);
    return name === 'Today' ? clock(iso) : name === 'Yesterday' || name.includes(' ') ? name : name.slice(0, 3);
}

const QUIET = 10 * 60_000;

/**
 * What to draw around each message, newest first: the day above it when the day
 * changes, and the time below it when the talk pauses or the other side answers.
 */
export function layout<T extends { created_at: string; sender_id: string }>(messages: T[], now = Date.now()): { message: T; day: string | null; time: string | null; last: boolean }[] {
    return messages.map((message, i) => {
        const newer = messages[i - 1];
        const older = messages[i + 1];
        const last = !newer || newer.sender_id !== message.sender_id || Date.parse(newer.created_at) - Date.parse(message.created_at) > QUIET;
        return {
            message,
            day: !older || midnight(Date.parse(older.created_at)) !== midnight(Date.parse(message.created_at)) ? dayName(message.created_at, now) : null,
            time: last ? clock(message.created_at) : null,
            last,
        };
    });
}
