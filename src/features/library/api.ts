import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';

export type Guide = Tables<'library_guides'>;
export type GuideCard = Pick<Guide, 'id' | 'slug' | 'title' | 'summary' | 'minutes' | 'position' | 'published_at' | 'while_waiting' | 'updated_at'>;
export type GuideVersion = Tables<'library_guide_versions'> & { writer: { display_name: string } | null };

/** The rules live at this address; the checklist and the waiting page link to it. */
export const RULES = 'rules';

export class ChangedMeanwhile extends Error {}

function unwrap<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
    if (error) throw error.code === 'PT409' ? new ChangedMeanwhile(error.message) : new Error(error.message);
    return data as NonNullable<T>;
}

/** What the reader may see, in order. The database decides which guides those are. */
export async function getGuides({ hidden = false } = {}): Promise<GuideCard[]> {
    let query = supabase.from('library_guides').select('id, slug, title, summary, minutes, position, published_at, while_waiting, updated_at').order('position');
    if (!hidden) query = query.not('published_at', 'is', null);
    return unwrap(await query);
}
export async function getGuide(slug: string): Promise<Guide | null> {
    const { data, error } = await supabase.from('library_guides').select('*').eq('slug', slug).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
}

/** When I finished the rules, or null. Works for applicants too. */
export async function rulesReadAt(): Promise<string | null> {
    const { data, error } = await supabase.rpc('rules_read_at');
    if (error) throw new Error(error.message);
    return data;
}
export async function markRulesRead(): Promise<void> {
    const { error } = await supabase.rpc('mark_rules_read');
    if (error) throw new Error(error.message);
}

// Admins. The database checks who is asking.
export const createGuide = async (title: string): Promise<string> => unwrap(await supabase.rpc('create_guide', { p_title: title }));
export const saveGuide = async (id: string, version: number, text: Pick<Guide, 'title' | 'summary' | 'body'>): Promise<number> =>
    unwrap(await supabase.rpc('save_guide', { p_guide: id, p_version: version, p_title: text.title, p_summary: text.summary, p_body: text.body }));
export async function publishGuide(id: string, on: boolean): Promise<void> {
    const { error } = await supabase.rpc('publish_guide', { p_guide: id, p_on: on });
    if (error) throw new Error(error.message);
}
export async function orderGuides(ids: string[]): Promise<void> {
    const { error } = await supabase.rpc('order_guides', { p_guides: ids });
    if (error) throw new Error(error.message);
}
export const getVersions = async (id: string): Promise<GuideVersion[]> => unwrap(await supabase.from('library_guide_versions')
    .select('*, writer:profiles!saved_by(display_name)').eq('guide_id', id).order('version', { ascending: false }).limit(50)) as GuideVersion[];
