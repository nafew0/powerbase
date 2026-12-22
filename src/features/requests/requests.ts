import { useEffect, useId, useRef } from 'react';
import { supabase } from '@/services/supabase';
import { sayError, type ContactMethods, type Listing } from '../profile-business/business';

// Requests are written and read only through the database functions of P7
// (supabase/migrations/20261226100100_astra_requests.sql). A provider gets the
// buyer's name and photo and nothing that leads to the buyer.

export interface RequestBase {
    id: string;
    league: string;
    trade: string;
    area: string;
    details: string;
    status: 'open' | 'closed';
    /** Still in the badge holder's 24 hours. */
    with_holder: boolean;
    created_at: string;
    opens_at: string;
    closes_at: string;
}
/** A provider as the buyer sees them: the directory card and how to reach them. */
export interface RequestMember extends Listing { saved: boolean; contacts: ContactMethods | null }
export interface InterestedMember extends RequestMember { note: string; interested_at: string }
export type CloseReason = 'connected' | 'not_needed' | 'no_match' | 'expired' | 'left_league';
interface BuyerFields {
    holder: { username: string; display_name: string; avatar_url: string | null } | null;
    interested: InterestedMember[];
    recommendation: (RequestMember & { recommended_by: string | null; recommended_at: string }) | null;
    /** The day of the question that waits for an answer. */
    follow_up: number | null;
    closed_at: string | null;
    close_reason: CloseReason | null;
    connected: boolean;
    connected_with: string | null;
}
export interface BuyerRequest extends RequestBase, BuyerFields { role: 'buyer' }
export interface ProviderRequest extends RequestBase {
    role: 'provider';
    can_answer: boolean;
    buyer: { display_name: string; avatar_url: string | null };
    my_interest: { note: string; created_at: string } | null;
}
export interface AdminRequest extends RequestBase, BuyerFields {
    role: 'admin';
    trade_id: string;
    market_id: string;
    buyer: { user_id: string; username: string; display_name: string; avatar_url: string | null };
    follow_ups: { day: number; answer: FollowUpAnswer | null }[];
}
export type FollowUpAnswer = 'yes' | 'no' | 'looking';
export interface Preview {
    holder: { user_id: string; username: string; display_name: string; avatar_url: string | null } | null;
    providers: number;
}
export const MAX_OPEN = 3;

type Reply = PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
async function ask<T>(call: Reply, fallback = 'This did not work. Please try again.'): Promise<T> {
    const { data, error } = await call;
    if (error) throw new Error(sayError(error, fallback));
    return data as T;
}
/** The generated types do not know that an argument may be null. */
const orNull = (value: string | null | undefined) => (value || null) as string;

export const getMine = () => ask<BuyerRequest[]>(supabase.rpc('my_requests'));
export const getForMe = () => ask<ProviderRequest[]>(supabase.rpc('requests_for_me'));
export async function getRequest(id: string): Promise<BuyerRequest | ProviderRequest | null> {
    // A link that was cut short is simply a request that is not there.
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
    return ask(supabase.rpc('get_request', { p_request: id }));
}
export interface Target { league: string; trade: string; area: string }
export const previewRequest = (target: Target) => ask<Preview>(
    supabase.rpc('preview_request', { p_league: target.league, p_trade: target.trade, p_market: target.area }));
/** `first` is the holder the buyer was shown; the database refuses if that changed. */
export const sendRequest = (target: Target, details: string, first: string | null) => ask<string>(
    supabase.rpc('send_request', { p_league: target.league, p_trade: target.trade, p_market: target.area, p_details: details, p_first: orNull(first) }),
    'Your request could not be sent. Please try again.');
export const expressInterest = (id: string, note: string) => ask<void>(supabase.rpc('express_interest', { p_request: id, p_note: note }));
export const withdrawInterest = (id: string) => ask<void>(supabase.rpc('withdraw_interest', { p_request: id }));
export const answerFollowUp = (id: string, answer: FollowUpAnswer, member?: string) => ask<void>(
    supabase.rpc('answer_follow_up', { p_request: id, p_answer: answer, p_member: member }));
export const closeRequest = (id: string, outcome: 'connected' | 'not_needed' | 'no_match', member?: string) => ask<void>(
    supabase.rpc('close_request', { p_request: id, p_outcome: outcome, p_member: member }));

export type AdminStatus = '' | 'holder' | 'open' | 'waiting' | 'closed';
export const ADMIN_PAGE = 20;
export const getAdminRequests = (filters: { status: string; league: string; trade: string; offset: number }) =>
    ask<{ total: number; rows: AdminRequest[] }>(supabase.rpc('admin_requests', {
        p_status: filters.status || undefined, p_league: filters.league || undefined, p_trade: filters.trade || undefined,
        p_limit: ADMIN_PAGE, p_offset: filters.offset,
    }));
export const recommendMember = (id: string, member: string | null) => ask<void>(
    supabase.rpc('recommend_member', { p_request: id, p_member: orNull(member) }));

const CLOSED: Record<CloseReason, string> = {
    connected: 'Closed. You connected.',
    not_needed: 'Closed. No longer needed.',
    no_match: 'Closed without a match.',
    expired: 'Closed after 14 days.',
    left_league: 'Closed when you left the league.',
};
/** Where a buyer's request stands, in one line. */
export function buyerStatus(request: BuyerRequest | AdminRequest): string {
    if (request.status === 'closed') {
        if (request.connected && request.connected_with) return `Closed. Connected with ${request.connected_with}.`;
        return request.close_reason ? CLOSED[request.close_reason] : 'Closed.';
    }
    const count = request.interested.length;
    const answers = count ? `${count} interested` : 'Nobody has answered yet';
    if (request.with_holder) return `With ${request.holder?.display_name ?? 'the badge holder'} first. ${answers}.`;
    return `Open to every provider. ${answers}.`;
}
export function providerStatus(request: ProviderRequest): string {
    if (request.status === 'closed') return 'Closed.';
    if (request.my_interest) return 'You are interested.';
    return request.with_holder ? 'Only you can see this now.' : 'Open to every provider with this trade in this area.';
}
/** People the buyer can name as the one they talked to. */
export function contactsOf(request: BuyerRequest): { user_id: string; display_name: string }[] {
    const people = [...request.interested, ...(request.recommendation ? [request.recommendation] : [])];
    return people.filter((person, index) => people.findIndex(other => other.user_id === person.user_id) === index);
}
/** The soonest moment one of these requests opens to everyone. */
export function nextOpening(requests: RequestBase[], now = Date.now()): number | null {
    const times = requests.filter(r => r.with_holder).map(r => new Date(r.opens_at).getTime()).filter(time => time > now);
    return times.length ? Math.min(...times) : null;
}

/**
 * Loads again when a request notice arrives, when the member comes back to the
 * page, and at the moment a request opens. Notices are the only live channel:
 * requests themselves are never broadcast.
 */
export function useLiveReload(userId: string | undefined, reload: () => void, opening: number | null) {
    const latest = useRef(reload);
    latest.current = reload;
    const name = useId();
    useEffect(() => {
        if (!userId) return;
        const channel = supabase.channel(`requests-${userId}-${name}`).on('postgres_changes',
            { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
            ({ new: row }) => { if (String((row as { type?: string }).type).startsWith('request_')) latest.current(); }).subscribe();
        const back = () => { if (document.visibilityState === 'visible') latest.current(); };
        document.addEventListener('visibilitychange', back);
        return () => { document.removeEventListener('visibilitychange', back); void supabase.removeChannel(channel); };
    }, [userId, name]);
    useEffect(() => {
        if (!opening) return;
        const timer = window.setTimeout(() => latest.current(), Math.max(0, opening - Date.now()) + 1000);
        return () => window.clearTimeout(timer);
    }, [opening]);
}
