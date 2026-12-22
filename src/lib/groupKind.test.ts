import { describe, expect, it } from 'vitest';
import { groupKind, groupPath } from './groupKind';

describe('group kinds', () => {
    it('links classrooms and leagues to their own sections', () => {
        expect(groupPath({ kind: 'classroom', slug: 'sales-101' })).toBe('/classrooms/sales-101');
        expect(groupPath({ kind: 'league', slug: 'sflbl' }, '/settings')).toBe('/leagues/sflbl/settings');
    });

    it('treats a missing kind as a league', () => {
        expect(groupKind(null)).toBe('league');
        expect(groupKind({ kind: null })).toBe('league');
    });
});
