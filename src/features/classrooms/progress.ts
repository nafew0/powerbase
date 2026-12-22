import { supabase } from '@/services/supabase';

export interface ClassroomProgress {
    lessons: number;
    completed: number;
}

/** Lesson totals and this member's completed lessons, per classroom. */
export function countProgress(
    lessons: Array<{ id: string; group_id: string }>,
    completedIds: Iterable<string>,
): Record<string, ClassroomProgress> {
    const done = new Set(completedIds);
    const result: Record<string, ClassroomProgress> = {};
    for (const lesson of lessons) {
        const entry = result[lesson.group_id] ??= { lessons: 0, completed: 0 };
        entry.lessons += 1;
        if (done.has(lesson.id)) entry.completed += 1;
    }
    return result;
}

export async function getClassroomProgress(groupIds: string[], userId: string) {
    if (!groupIds.length) return {};
    const [lessons, completions] = await Promise.all([
        supabase.from('recordings').select('id, group_id').in('group_id', groupIds).not('module_id', 'is', null),
        supabase.from('lesson_completions').select('recording_id').eq('user_id', userId),
    ]);
    if (lessons.error) throw lessons.error;
    if (completions.error) throw completions.error;
    return countProgress(lessons.data, completions.data.map(row => row.recording_id));
}
