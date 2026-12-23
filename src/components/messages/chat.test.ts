import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/message', () => ({ PHOTO_ONLY: 'Attachment' }));
import { merge, place, preview, shortTime, type ChatMessage } from './chat';

const message = (id: string, sender: string, time: string, more = {}) => ({ id, sender_id: sender, content: id, created_at: time, ...more }) as ChatMessage;

describe('chat', () => {
    it('starts a new day once and keeps quick messages together', () => {
        const placed = place([
            message('a', 'maya', '2026-12-01T10:00:00'),
            message('b', 'maya', '2026-12-01T10:03:00'),
            message('c', 'maya', '2026-12-01T10:20:00'),
            message('d', 'arif', '2026-12-01T10:21:00'),
            message('e', 'arif', '2026-12-02T10:21:00'),
        ]);
        expect(placed.map(({ day }) => !!day)).toEqual([true, false, false, false, true]);
        expect(placed.map(({ first, last }) => `${first ? 'F' : '-'}${last ? 'L' : '-'}`)).toEqual(['F-', '-L', 'FL', 'FL', 'FL']);
    });

    it('replaces a message by id, keeps the order and never loses photos', () => {
        const photo = { assets: [{ id: 'p' }] };
        const now = [message('a', 'maya', '2026-12-01T10:00:00', photo), message('c', 'maya', '2026-12-01T10:05:00', { pending: true })];
        const next = merge(now, [message('c', 'maya', '2026-12-01T10:05:01'), message('b', 'arif', '2026-12-01T10:02:00'), message('a', 'maya', '2026-12-01T10:00:00', { assets: [] })]);
        expect(next.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
        expect(next[0].assets).toHaveLength(1);
        expect(next[2].pending).toBeUndefined();
    });

    it('says who wrote last, and "Photo" for a photo without words', () => {
        expect(preview(message('Hello', 'maya', '2026-12-01T10:00:00'), 'maya')).toBe('You: Hello');
        expect(preview(message('Attachment', 'arif', '2026-12-01T10:00:00'), 'maya')).toBe('Photo');
    });

    it('shortens the time with its age', () => {
        const now = new Date();
        const daysAgo = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 14, 14);
        expect(shortTime(daysAgo(0))).toBe('2:14 PM');
        expect(shortTime(daysAgo(1))).toBe('Yesterday');
        expect(shortTime(daysAgo(3))).toMatch(/^\w{3}$/);
        expect(shortTime(daysAgo(30))).toMatch(/^\w{3} \d+/);
    });
});
