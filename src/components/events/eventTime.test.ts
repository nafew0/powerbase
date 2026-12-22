import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase', () => ({ supabase: {} }));

import { summarizeAnswers } from '@/services/event';
import { buildCalendarFile, eventState, safeMeetingUrl } from './eventTime';

const event = {
    id: 'abc', title: 'Class call; week 1, live', description: 'Bring questions\nand a notebook',
    start_time: '2027-01-05T23:00:00.000Z', end_time: '2027-01-06T00:00:00.000Z', meeting_url: 'https://zoom.us/j/1',
};

describe('event times', () => {
    it('knows when an event is on, coming or over', () => {
        expect(eventState(event, new Date('2027-01-05T22:59:00Z'))).toBe('upcoming');
        expect(eventState(event, new Date('2027-01-05T23:30:00Z'))).toBe('live');
        expect(eventState(event, new Date('2027-01-06T00:00:00Z'))).toBe('past');
    });

    it('links only to web addresses', () => {
        expect(safeMeetingUrl('https://meet.google.com/abc')).toBe('https://meet.google.com/abc');
        expect(safeMeetingUrl('javascript:alert(1)')).toBeNull();
        expect(safeMeetingUrl(null)).toBeNull();
    });
});

describe('calendar file', () => {
    const file = buildCalendarFile(event, new Date('2027-01-01T00:00:00Z'));

    it('uses UTC times and escapes the text', () => {
        expect(file).toContain('DTSTART:20270105T230000Z\r\n');
        expect(file).toContain('DTEND:20270106T000000Z\r\n');
        expect(file).toContain('SUMMARY:Class call\\; week 1\\, live\r\n');
        expect(file.replace(/\r\n /g, '')).toContain('DESCRIPTION:Bring questions\\nand a notebook\\n\\nJoin: https://zoom.us/j/1');
    });

    it('folds long lines to 75 bytes', () => {
        const long = buildCalendarFile({ ...event, title: 'ক্লাস '.repeat(40) });
        expect(Math.max(...long.split('\r\n').map(line => new TextEncoder().encode(line).length))).toBeLessThanOrEqual(75);
    });
});

describe('event answers', () => {
    it('counts answers and finds my own', () => {
        expect(summarizeAnswers([
            { user_id: 'me', status: 'maybe' }, { user_id: 'a', status: 'going' }, { user_id: 'b', status: 'going' },
        ], 'me')).toEqual({ attendeeCount: { going: 2, maybe: 1, not_going: 0 }, userRSVP: 'maybe' });
    });
});
