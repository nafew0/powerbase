import { format, isSameDay } from 'date-fns';

type Timed = { start_time: string; end_time: string };
type CalendarFile = Timed & {
    id: string;
    title: string;
    description?: string | null;
    location?: string | null;
    meeting_url?: string | null;
};

/** The reader's own time zone, for example "EST". Members live in several. */
export function zoneName(date: Date): string {
    return new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date).find(part => part.type === 'timeZoneName')?.value ?? '';
}

export function eventTimes({ start_time, end_time }: Timed): { day: string; hours: string } {
    const start = new Date(start_time);
    const end = new Date(end_time);
    const last = isSameDay(start, end) ? format(end, 'h:mm a') : format(end, 'EEE, MMM d, h:mm a');
    return { day: format(start, 'EEEE, MMMM d, yyyy'), hours: `${format(start, 'h:mm a')} – ${last} ${zoneName(start)}` };
}

export function eventState({ start_time, end_time }: Timed, now = new Date()): 'upcoming' | 'live' | 'past' {
    if (new Date(end_time) <= now) return 'past';
    return new Date(start_time) <= now ? 'live' : 'upcoming';
}

/** Only web addresses may become a link. */
export function safeMeetingUrl(url?: string | null): string | null {
    return url && /^https?:\/\/\S+$/i.test(url) ? url : null;
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeText = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Lines longer than 75 bytes must continue on the next line after a space (RFC 5545). */
function fold(line: string): string {
    const encoder = new TextEncoder();
    let result = '';
    let size = 0;
    for (const char of line) {
        const bytes = encoder.encode(char).length;
        if (size + bytes > 73) {
            result += '\r\n ';
            size = 1;
        }
        result += char;
        size += bytes;
    }
    return result;
}

/** An .ics file that Apple, Google and Outlook calendars open. */
export function buildCalendarFile(event: CalendarFile, now = new Date()): string {
    const link = safeMeetingUrl(event.meeting_url);
    const details = [event.description, link && `Join: ${link}`].filter(Boolean).join('\n\n');
    return [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PowerBase//Calendar//EN', 'BEGIN:VEVENT',
        `UID:${event.id}@powerbase`,
        `DTSTAMP:${stamp(now.toISOString())}`,
        `DTSTART:${stamp(event.start_time)}`,
        `DTEND:${stamp(event.end_time)}`,
        `SUMMARY:${escapeText(event.title)}`,
        ...(details ? [`DESCRIPTION:${escapeText(details)}`] : []),
        ...(event.location || link ? [`LOCATION:${escapeText(event.location || link || '')}`] : []),
        'END:VEVENT', 'END:VCALENDAR', '',
    ].map(fold).join('\r\n');
}

export function downloadCalendarFile(event: CalendarFile): void {
    const url = URL.createObjectURL(new Blob([buildCalendarFile(event)], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${event.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'event'}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
