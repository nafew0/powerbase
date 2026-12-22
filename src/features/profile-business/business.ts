import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';

// Business profiles are written and read only through the database functions of
// P4 (supabase/migrations/20261224090000_astra_directory.sql). They leave out
// whatever the viewer may not see, so these types say "null" where it matters.

export type Intent = 'find' | 'offer' | 'both';
export interface TradeBadge { league: string; trade: string }

/** What a card shows: the basic listing and the member's marks. */
export interface Listing {
    user_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    trade: string | null;
    area: string | null;
    headline: string | null;
    full_profile: boolean;
    verified: boolean;
    invited: boolean;
    invited_by: string | null;
    badges: TradeBadge[];
}
export interface DirectoryRow extends Listing { saved: boolean; total: number }
export interface SavedContact extends Listing { note: string | null; saved_at: string }

export const SOCIAL_SITES = ['instagram', 'facebook', 'linkedin', 'tiktok', 'youtube', 'x'] as const;
export type SocialSite = (typeof SOCIAL_SITES)[number];
export const SOCIAL_LABEL: Record<SocialSite, string> = {
    instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', x: 'X',
};

export interface FullProfile {
    bio: string | null;
    photos: string[];
    social_links: Partial<Record<SocialSite, string>>;
    website: string | null;
    areas: { id: string; name: string }[];
}
export interface ContactMethods { phone: string | null; email: string | null; whatsapp: string | null; messenger: string | null }

export interface BusinessProfile {
    user_id: string;
    intent: Intent | null;
    trade_id: string | null;
    trade: string | null;
    market_id: string | null;
    area: string | null;
    headline: string | null;
    full_profile: boolean;
    verified: boolean;
    invited: boolean;
    invited_by: string | null;
    badges: TradeBadge[];
    leagues: { name: string; slug: string }[];
    saved: boolean;
    /** Only filled for your own profile. */
    can_have_website: boolean | null;
    /** Null while the full profile is locked. */
    full: FullProfile | null;
    /** Null while locked, for buyers, and when nothing was added. */
    contacts: ContactMethods | null;
}
export interface UnlockProgress { unlocked: boolean; days_left: number; points_left: number }
export interface Lookups {
    leagues: Pick<Tables<'groups'>, 'id' | 'name' | 'slug'>[];
    trades: Tables<'trades'>[];
    markets: Tables<'markets'>[];
}

type Failure = { code?: string; message: string };
/** Our own database messages are written for members; anything else is not. */
export function sayError(error: Failure, fallback: string): string {
    return error.code === 'P0001' ? `${error.message}.` : fallback;
}
async function run(call: PromiseLike<{ error: Failure | null }>, fallback: string) {
    const { error } = await call;
    if (error) throw new Error(sayError(error, fallback));
}

export const PAGE_SIZE = 20;
export async function searchDirectory(filters: { query?: string; trade?: string; area?: string; league?: string; offset?: number; limit?: number }): Promise<DirectoryRow[]> {
    const { data, error } = await supabase.rpc('search_directory', {
        p_query: filters.query || undefined, p_trade: filters.trade || undefined, p_area: filters.area || undefined,
        p_league: filters.league || undefined, p_limit: filters.limit ?? PAGE_SIZE, p_offset: filters.offset ?? 0,
    });
    if (error) throw error;
    return data as unknown as DirectoryRow[];
}
export async function getBusinessProfile(userId: string): Promise<BusinessProfile | null> {
    const { data, error } = await supabase.rpc('member_business_profile', { p_member: userId });
    if (error) throw error;
    return data as unknown as BusinessProfile | null;
}
export async function getUnlockProgress(): Promise<UnlockProgress | null> {
    const { data, error } = await supabase.rpc('full_profile_progress');
    if (error) throw error;
    return data[0] ?? null;
}

export const saveListing = (value: { intent: Intent; trade: string; market: string; headline: string }) => run(
    supabase.rpc('save_business_listing', {
        p_intent: value.intent, p_trade: (value.trade || null) as string, p_market: (value.market || null) as string, p_headline: value.headline,
    }), 'Your listing could not be saved. Please try again.');
export const saveFullProfile = (value: { bio: string; areas: string[]; photos: string[]; links: Partial<Record<SocialSite, string>>; website: string }) => run(
    supabase.rpc('save_full_profile', {
        p_bio: value.bio, p_areas: value.areas, p_photos: value.photos, p_social_links: value.links, p_website: value.website,
    }), 'Your profile could not be saved. Check the links and try again.');
export const saveContactMethods = (value: { phone: string; email: string; whatsapp: string; messenger: string }) => run(
    supabase.rpc('save_contact_methods', {
        p_phone: value.phone, p_email: value.email, p_whatsapp: value.whatsapp, p_messenger: value.messenger,
    }), 'Your contact methods could not be saved. Check them and try again.');

/** Leave the note out to keep the current one; an empty note clears it. */
export const saveContact = (userId: string, note?: string) => run(
    supabase.rpc('save_contact', { p_contact: userId, p_note: note }), 'This contact could not be saved. Please try again.');
export const removeContact = (userId: string) => run(
    supabase.rpc('remove_contact', { p_contact: userId }), 'This contact could not be removed. Please try again.');
export async function listSavedContacts(): Promise<SavedContact[]> {
    const { data, error } = await supabase.rpc('list_saved_contacts');
    if (error) throw error;
    return data as unknown as SavedContact[];
}

/** Leagues, trades and areas for filters and forms. */
export function useLookups() {
    const [lookups, setLookups] = useState<Lookups>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        void Promise.all([
            supabase.from('groups').select('id,name,slug').eq('kind', 'league').order('name'),
            supabase.from('trades').select('*').order('name'),
            supabase.from('markets').select('*').order('name'),
        ]).then(([leagues, trades, markets]) => {
            if (!active) return;
            if (leagues.error || trades.error || markets.error) return setFailed(true);
            setLookups({ leagues: leagues.data, trades: trades.data, markets: markets.data });
        });
        return () => { active = false; };
    }, []);
    return { lookups, failed };
}

const SITE_HOST: Record<SocialSite, RegExp> = {
    instagram: /^(www\.)?instagram\.com$/,
    facebook: /^([a-z0-9-]+\.)?(facebook|fb)\.com$/,
    linkedin: /^([a-z0-9-]+\.)?linkedin\.com$/,
    tiktok: /^(www\.)?tiktok\.com$/,
    youtube: /^((www\.|m\.)?youtube\.com|youtu\.be)$/,
    x: /^(www\.)?(x|twitter)\.com$/,
};
const SITE_BASE: Record<SocialSite, string> = {
    instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', linkedin: 'https://www.linkedin.com/in/',
    tiktok: 'https://www.tiktok.com/@', youtube: 'https://www.youtube.com/@', x: 'https://x.com/',
};

/** Reads "example.com/me", "http://…" or "https://…" as an https address; null when it is none. */
export function toHttps(input: string): URL | null {
    const text = input.trim();
    if (/\s/.test(text) || (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^https?:\/\//i.test(text))) return null;
    try {
        const url = new URL(`https://${text.replace(/^https?:\/\//i, '')}`);
        return /\.[a-z]{2,}$/i.test(url.hostname) && !url.username ? url : null;
    } catch {
        return null;
    }
}
/** Accepts a name, "@name" or a link to the right site. Empty stays empty; null means it is not usable. */
export function toSocialLink(site: SocialSite, input: string): string | null {
    const text = input.trim();
    if (!text) return '';
    if (/^@?[\w.-]+$/.test(text) && !/\.com$|\.be$/i.test(text)) return SITE_BASE[site] + text.replace(/^@/, '');
    const url = toHttps(text);
    return url && SITE_HOST[site].test(url.hostname) && url.pathname.length > 1 ? url.href : null;
}
export function toMessengerLink(input: string): string | null {
    const text = input.trim();
    if (!text) return '';
    if (/^@?[\w.-]+$/.test(text) && !/\.(com|me)$/i.test(text)) return `https://m.me/${text.replace(/^@/, '')}`;
    const url = toHttps(text);
    return url && /^(m\.me|(www\.)?messenger\.com|(www\.|m\.)?facebook\.com)$/.test(url.hostname) && url.pathname.length > 1 ? url.href : null;
}
/** WhatsApp needs the country code: "+1 305 555 0134" becomes "+13055550134". */
export function toWhatsApp(input: string): string | null {
    const text = input.trim();
    if (!text) return '';
    const number = text.replace(/[\s().-]/g, '');
    return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

/** "18 points and 2 days to go" (docs/DESIGN.md §8). */
export function progressText({ days_left, points_left }: UnlockProgress): string {
    const parts = [
        points_left > 0 && `${points_left} ${points_left === 1 ? 'point' : 'points'}`,
        days_left > 0 && `${days_left} ${days_left === 1 ? 'day' : 'days'}`,
    ].filter(Boolean);
    return parts.length ? `${parts.join(' and ')} to go` : 'opening within the hour';
}
export function progressValue({ days_left, points_left }: UnlockProgress): number {
    return (Math.max(0, 7 - days_left) / 7 + Math.max(0, 75 - points_left) / 75) / 2;
}
