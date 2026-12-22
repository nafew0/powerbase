import { supabase, tokenStore } from './client';
import { ENV } from './env';
import { base64Url } from '@/lib/base64';

export interface Classroom { id: string; name: string; slug: string; description: string | null; cover_url: string | null; is_private: boolean; members: number; joined: boolean; lessons: number; done: number; next: { id: string; title: string } | null }
export interface LessonRow { id: string; title: string; video_platform: string | null; module_id: string; done: boolean }
export interface ModuleRow { id: string; title: string; description: string | null; lessons: LessonRow[] }
export interface Lesson { id: string; title: string; description: string | null; content: string | null; video_url: string | null; video_platform: 'youtube' | 'vimeo' | 'upload' | null; video_id: string | null; module_id: string | null; group_id: string }
export interface LessonFile { id: string; module_id: string | null; name: string; url: string; size: number | null; mime: string | null }

const inOrder = <T extends { display_order: number | null; created_at: string | null }>(a: T, b: T) => (a.display_order ?? 0) - (b.display_order ?? 0) || (a.created_at ?? '').localeCompare(b.created_at ?? '');

/** Modules with their lessons in teaching order, for one classroom or all of them. */
async function outline(userId: string, groupId?: string) {
    let modules = supabase.from('modules').select('id, group_id, title, description, display_order, created_at');
    let lessons = supabase.from('recordings').select('id, group_id, module_id, title, video_platform, display_order, created_at').not('module_id', 'is', null);
    if (groupId) { modules = modules.eq('group_id', groupId); lessons = lessons.eq('group_id', groupId); }
    const [m, l, c] = await Promise.all([modules, lessons, supabase.from('lesson_completions').select('recording_id').eq('user_id', userId)]);
    for (const result of [m, l, c]) if (result.error) throw result.error;
    const done = new Set(c.data!.map(row => row.recording_id));
    const rows = [...l.data!].sort(inOrder);
    return [...m.data!].sort(inOrder).map(module => ({
        id: module.id, group_id: module.group_id, title: module.title, description: module.description,
        lessons: rows.filter(row => row.module_id === module.id).map((row): LessonRow => ({ id: row.id, title: row.title, video_platform: row.video_platform, module_id: module.id, done: done.has(row.id) })),
    }));
}

/** Private classrooms come back only for their members and admins. */
export async function listClassrooms(userId: string): Promise<Classroom[]> {
    const [groups, mine, modules] = await Promise.all([
        supabase.from('groups').select('id, name, slug, description, cover_url, is_private, group_members(count)').eq('kind', 'classroom').order('created_at'),
        supabase.from('group_members').select('group_id').eq('user_id', userId),
        outline(userId),
    ]);
    if (groups.error) throw groups.error;
    if (mine.error) throw mine.error;
    const joined = new Set(mine.data.map(row => row.group_id));
    return (groups.data as unknown as (Omit<Classroom, 'members' | 'joined' | 'lessons' | 'done' | 'next'> & { group_members: { count: number }[] })[]).map(({ group_members, ...group }) => {
        const lessons = modules.filter(module => module.group_id === group.id).flatMap(module => module.lessons);
        const next = lessons.find(lesson => !lesson.done);
        return { ...group, members: group_members[0]?.count ?? 0, joined: joined.has(group.id), lessons: lessons.length, done: lessons.filter(lesson => lesson.done).length, next: next ? { id: next.id, title: next.title } : null };
    });
}

export const classroomOutline = (groupId: string, userId: string): Promise<ModuleRow[]> => outline(userId, groupId);

export async function classroomFiles(groupId: string): Promise<LessonFile[]> {
    const { data, error } = await supabase.from('group_assets').select('id, module_id, asset:assets!asset_id(filename, file_url, file_size, mime_type)').eq('group_id', groupId).order('created_at', { ascending: false });
    if (error) throw error;
    return (data as unknown as { id: string; module_id: string | null; asset: { filename: string; file_url: string; file_size: number | null; mime_type: string | null } | null }[])
        .flatMap(row => (row.asset ? [{ id: row.id, module_id: row.module_id, name: row.asset.filename, url: row.asset.file_url, size: row.asset.file_size, mime: row.asset.mime_type }] : []));
}

export async function getLesson(id: string): Promise<Lesson | null> {
    const { data, error } = await supabase.from('recordings').select('id, title, description, content, video_url, video_platform, video_id, module_id, group_id').eq('id', id).maybeSingle();
    if (error) throw error;
    return data as Lesson | null;
}

export async function markLesson(userId: string, lesson: { id: string; module_id: string }, done: boolean): Promise<void> {
    const { error } = done
        ? await supabase.from('lesson_completions').insert({ user_id: userId, recording_id: lesson.id, module_id: lesson.module_id })
        : await supabase.from('lesson_completions').delete().eq('user_id', userId).eq('recording_id', lesson.id);
    if (error && error.code !== '23505') throw error;
}

/** A signed link for one uploaded lesson video. It works for three hours. */
export async function videoLink(marker: string): Promise<string> {
    const response = await fetch(`${ENV.apiUrl}/api/upload/ticket/${base64Url(marker.replace(/^private:/, ''))}`, { headers: { Authorization: `Bearer ${tokenStore.get() ?? ''}` } });
    if (!response.ok) throw new Error(response.status === 403 ? 'You cannot open this video.' : 'The video could not be loaded.');
    return ((await response.json()) as { url: string }).url;
}
