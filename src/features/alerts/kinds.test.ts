import { describe, expect, it } from 'vitest';
import { Constants } from '@/types/database';
import { alertKind, alertLink, groupByDay } from './kinds';

const at = (day: number, hour: number) => ({ created_at: new Date(2026, 11, day, hour).toISOString() });

describe('alerts', () => {
    it('has an icon and a name for every type the database can send', () => {
        for (const type of Constants.public.Enums.notification_type) expect(alertKind(type).label, type).not.toBe('Alert');
        expect(alertKind('something_new').label).toBe('Alert');
    });
    it('opens only addresses inside PowerBase', () => {
        const open = (link: string | null, source_id: string | null = null) => alertLink({ link, source_id });
        expect(open('/post/1')).toBe('/post/1');
        expect(open('//evil.test')).toBeNull();
        expect(open('https://evil.test')).toBeNull();
        expect(open(null)).toBeNull();
    });
    it('opens a comment inside its post or lesson, and nothing else', () => {
        expect(alertLink({ link: '/post/p1', source_id: 'c1' })).toBe('/post/p1?comment=c1');
        expect(alertLink({ link: '/classrooms/sales?lesson=l1', source_id: 'c1' })).toBe('/classrooms/sales?lesson=l1&comment=c1');
        expect(alertLink({ link: '/post/p1', source_id: 'p1' })).toBe('/post/p1');
        expect(alertLink({ link: '/calendar?event=e1', source_id: 'e2' })).toBe('/calendar?event=e1');
    });
    it('groups by day, newest first', () => {
        const groups = groupByDay([at(23, 9), at(23, 0), at(22, 23), at(20, 12)], new Date(2026, 11, 23, 18));
        expect(groups.map(group => [group.label, group.alerts.length])).toEqual([['Today', 2], ['Yesterday', 1], ['Sunday, December 20', 1]]);
    });
});
