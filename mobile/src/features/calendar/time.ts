type Timed = { start_time: string; end_time: string };

const hour = (date: Date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** "GMT+6", "GMT-3:30" or "GMT", from the minutes a phone is behind GMT. */
export function offsetName(minutesBehind: number): string {
    if (!minutesBehind) return 'GMT';
    const minutes = Math.abs(minutesBehind);
    return `GMT${minutesBehind < 0 ? '+' : '-'}${Math.floor(minutes / 60)}${minutes % 60 ? `:${String(minutes % 60).padStart(2, '0')}` : ''}`;
}

/**
 * The phone's own time zone, for example "EST". Members live in several. Some
 * phones answer a bare "GMT" for zones without a short name, which would be wrong.
 */
export function zoneName(date: Date): string {
    const name = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date).find(part => part.type === 'timeZoneName')?.value ?? '';
    return !name || /^(GMT|UTC)/.test(name) ? offsetName(date.getTimezoneOffset()) : name;
}

/** "Saturday, January 2" and "9:00 to 11:00 AM EST". */
export function eventTimes({ start_time, end_time }: Timed): { day: string; hours: string } {
    const start = new Date(start_time);
    const end = new Date(end_time);
    const same = dayKey(start) === dayKey(end);
    const [from, to] = [hour(start), hour(end)];
    const short = same && from.slice(-2) === to.slice(-2) ? from.replace(/\s?[AP]M$/, '') : from;
    return {
        day: start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
        hours: `${short} to ${same ? to : `${end.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${to}`} ${zoneName(start)}`.trim(),
    };
}

export function eventState({ start_time, end_time }: Timed, now = Date.now()): 'upcoming' | 'live' | 'past' {
    if (Date.parse(end_time) <= now) return 'past';
    return Date.parse(start_time) <= now ? 'live' : 'upcoming';
}

/** Only web addresses may be opened. */
export const safeMeeting = (url: string | null | undefined): string | null => (url && /^https?:\/\/\S+$/i.test(url) ? url : null);

/** A month as weeks of seven, starting on Sunday. Null is a day of another month. */
export function monthWeeks(year: number, month: number): (Date | null)[][] {
    const first = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: Math.ceil((first + count) / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => {
        const day = week * 7 + i - first + 1;
        return day > 0 && day <= count ? new Date(year, month, day) : null;
    }));
}

/** Every day an event touches, so a two-day event marks both. */
export function eventDays({ start_time, end_time }: Timed): string[] {
    const days: string[] = [];
    const day = new Date(start_time);
    // An event that ends at midnight does not touch the next day.
    const last = new Date(Date.parse(end_time) - 1);
    for (day.setHours(12, 0, 0, 0); days.length < 60; day.setDate(day.getDate() + 1)) {
        days.push(dayKey(day));
        if (dayKey(day) === dayKey(last) || day > last) break;
    }
    return days;
}
