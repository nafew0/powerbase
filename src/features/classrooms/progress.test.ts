import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase', () => ({ supabase: {} }));

import { countProgress } from './progress';

describe('classroom progress', () => {
    it('counts lessons and completed lessons per classroom', () => {
        const lessons = [
            { id: 'a', group_id: 'one' }, { id: 'b', group_id: 'one' }, { id: 'c', group_id: 'two' },
        ];
        expect(countProgress(lessons, ['b', 'deleted-lesson'])).toEqual({
            one: { lessons: 2, completed: 1 },
            two: { lessons: 1, completed: 0 },
        });
    });
});
