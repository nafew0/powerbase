import type { SocialSite, UnlockProgress } from '@/features/profile/links';
import { supabase } from './client';

// Business profiles are read and written only through the database functions of
// P4. They leave out what the viewer may not see, so "null" can mean "locked".
export type Intent = 'find' | 'offer' | 'both';
export interface TradeBadge { league: string; trade: string }
export interface Marks { verified: boolean; invited: boolean; invited_by: string | null; badges: TradeBadge[] }
export interface Listing extends Marks { user_id: string; username: string; display_name: string; avatar_url: string | null; trade: string | null; area: string | null; headline: string | null; full_profile: boolean }
export interface DirectoryRow extends Listing { saved: boolean; total: number }
export interface SavedContact extends Listing { note: string | null; saved_at: string }
export interface FullProfile { bio: string | null; photos: string[]; social_links: Partial<Record<SocialSite, string>>; website: string | null; areas: { id: string; name: string }[] }
export interface ContactMethods { phone: string | null; email: string | null; whatsapp: string | null; messenger: string | null }
export interface BusinessProfile extends Marks {
    user_id: string; intent: Intent | null; trade_id: string | null; trade: string | null; market_id: string | null; area: string | null; headline: string | null; full_profile: boolean;
    leagues: { name: string; slug: string }[]; saved: boolean;
    /** Only filled for your own profile. */
    can_have_website: boolean | null;
    /** Null while the full profile is locked. */
    full: FullProfile | null;
    /** Null for buyers, and when nothing was added. */
    contacts: ContactMethods | null;
}
export interface Choices { leagues: { id: string; name: string; slug: string }[]; trades: { id: string; name: string; scope: string }[]; markets: { id: string; group_id: string; name: string }[] }

/** Our own database messages are written for members; anything else is not. */
async function run(call: PromiseLike<{ error: { code?: string; message: string } | null }>, fallback: string): Promise<void> {
    const { error } = await call;
    if (error) throw new Error(error.code === 'P0001' ? `${error.message}.` : fallback);
}

export const DIRECTORY_PAGE = 20;
export interface Filters { query?: string; trade?: string | null; area?: string | null; league?: string | null }

export async function searchDirectory({ query, trade, area, league }: Filters, offset = 0): Promise<DirectoryRow[]> {
    const { data, error } = await supabase.rpc('search_directory', { p_query: query || undefined, p_trade: trade ?? undefined, p_area: area ?? undefined, p_league: league ?? undefined, p_limit: DIRECTORY_PAGE, p_offset: offset });
    if (error) throw error;
    return data as unknown as DirectoryRow[];
}

export async function businessProfile(userId: string): Promise<BusinessProfile | null> {
    const { data, error } = await supabase.rpc('member_business_profile', { p_member: userId });
    if (error) throw error;
    return data as unknown as BusinessProfile | null;
}

export async function unlockProgress(): Promise<UnlockProgress | null> {
    const { data, error } = await supabase.rpc('full_profile_progress');
    if (error) throw error;
    return data[0] ?? null;
}

/** Leagues, trades and areas, for filters and forms. */
export async function choices(): Promise<Choices> {
    const [leagues, trades, markets] = await Promise.all([
        supabase.from('groups').select('id, name, slug').eq('kind', 'league').order('created_at'),
        supabase.from('trades').select('id, name, scope').order('name'),
        supabase.from('markets').select('id, group_id, name').order('name'),
    ]);
    for (const result of [leagues, trades, markets]) if (result.error) throw result.error;
    return { leagues: leagues.data!, trades: trades.data!, markets: markets.data! } as Choices;
}

export const saveListing = (value: { intent: Intent; trade: string | null; market: string | null; headline: string }) => run(
    supabase.rpc('save_business_listing', { p_intent: value.intent, p_trade: value.trade as string, p_market: value.market as string, p_headline: value.headline }), 'Your listing could not be saved. Please try again.');
export const saveContactMethods = (value: { phone: string; email: string; whatsapp: string; messenger: string }) => run(
    supabase.rpc('save_contact_methods', { p_phone: value.phone, p_email: value.email, p_whatsapp: value.whatsapp, p_messenger: value.messenger }), 'Your contact methods could not be saved. Check them and try again.');
export const saveFullProfile = (value: { bio: string; areas: string[]; photos: string[]; links: Partial<Record<SocialSite, string>>; website: string }) => run(
    supabase.rpc('save_full_profile', { p_bio: value.bio, p_areas: value.areas, p_photos: value.photos, p_social_links: value.links, p_website: value.website }), 'Your profile could not be saved. Check the links and try again.');

/** Leave the note out to keep the current one; an empty note clears it. */
export const saveContact = (userId: string, note?: string) => run(supabase.rpc('save_contact', { p_contact: userId, p_note: note }), 'This contact could not be saved. Please try again.');
export const removeContact = (userId: string) => run(supabase.rpc('remove_contact', { p_contact: userId }), 'This contact could not be removed. Please try again.');
export async function savedContacts(): Promise<SavedContact[]> {
    const { data, error } = await supabase.rpc('list_saved_contacts');
    if (error) throw error;
    return data as unknown as SavedContact[];
}

export async function setAvatar(userId: string, url: string): Promise<void> {
    const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
    if (error) throw error;
}
