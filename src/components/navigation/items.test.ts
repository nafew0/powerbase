import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/features', () => ({
    PB_FEATURES: {
        directory: true,
        requests: true,
        alerts: false,
        me: true,
        library: true,
        classrooms: true,
        calendar: true,
    },
}));

import { getNavigationItems } from './items';

describe('shared desktop and mobile navigation', () => {
    it('lists the PowerBase destinations in DESIGN.md order', () => {
        const items = getNavigationItems(() => 'all');
        expect(items.map(item => item.href)).toEqual(['/', '/directory', '/requests', '/me', '/classrooms', '/calendar', '/leaderboard', '/library']);
    });

    it('hides items whose PowerBase feature flag is off', () => {
        const items = getNavigationItems(() => 'all');
        expect(items.some(item => item.href === '/alerts')).toBe(false);
    });

    it('marks the phone tabs and keeps the rest for wider screens', () => {
        const items = getNavigationItems(() => 'all');
        expect(items.filter(item => item.tab).map(item => item.name)).toEqual(['Home', 'Directory', 'Requests', 'Me']);
        expect(items.find(item => item.href === '/library')?.tab).toBeUndefined();
    });

    it('does not show any removed or hidden Roost feature', () => {
        const hrefs = getNavigationItems(() => 'all').map(item => item.href);
        for (const removed of ['/showcase', '/live', '/activations', '/roadmap', '/messages', '/explore']) {
            expect(hrefs).not.toContain(removed);
        }
    });
});
