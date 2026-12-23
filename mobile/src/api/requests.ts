import type { ContactMethods, Listing } from './business';
import { supabase } from './client';

// Service requests (P7). The database decides who sees a request and when. A
// provider gets the buyer's name and photo, and nothing that leads to them.
export interface RequestBase {
    id: string; league: string; trade: string; area: string; details: string; status: 'open' | 'closed';
    /** Still in the badge holder's 24 hours. */
    with_holder: boolean;
    created_at: string; opens_at: string; closes_at: string;
}
/** A provider as the buyer sees them: the directory card and how to reach them. */
export interface RequestMember extends Listing { saved: boolean; contacts: ContactMethods | null }
export interface InterestedMember extends RequestMember { note: string; interested_at: string }
export interface BuyerRequest extends RequestBase {
    role: 'buyer';
    holder: { username: string; display_name: string; avatar_url: string | null } | null;
    interested: InterestedMember[];
    recommendation: (RequestMember & { recommended_by: string | null; recommended_at: string }) | null;
    /** The day of the question that waits for an answer. */
    follow_up: number | null;
    closed_at: string | null;
    close_reason: 'connected' | 'not_needed' | 'no_match' | 'expired' | 'left_league' | null;
    connected: boolean;
    connected_with: string | null;
}
export interface ProviderRequest extends RequestBase {
    role: 'provider';
    can_answer: boolean;
    buyer: { display_name: string; avatar_url: string | null };
    my_interest: { note: string; created_at: string } | null;
}
export interface Preview { holder: { user_id: string; username: string; display_name: string; avatar_url: string | null } | null; providers: number }
export interface Target { league: string; trade: string; area: string }
export type Outcome = 'connected' | 'not_needed' | 'no_match';

type Reply = PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
/** Our own database messages are written for members; anything else is not. */
async function ask<T>(call: Reply, fallback = 'This did not work. Check your connection and try again.'): Promise<T> {
    const { data, error } = await call;
    if (error) throw new Error(error.code === 'P0001' ? `${error.message}.` : fallback);
    return data as T;
}

export const myRequests = () => ask<BuyerRequest[]>(supabase.rpc('my_requests'));
export const requestsForMe = () => ask<ProviderRequest[]>(supabase.rpc('requests_for_me'));
/** Null when it is gone, or meant for someone else. */
export const oneRequest = (id: string) => ask<BuyerRequest | ProviderRequest | null>(supabase.rpc('get_request', { p_request: id }));

export async function myGroupIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase.from('group_members').select('group_id').eq('user_id', userId);
    if (error) throw error;
    return data.map(row => row.group_id);
}
export const previewRequest = ({ league, trade, area }: Target) => ask<Preview>(supabase.rpc('preview_request', { p_league: league, p_trade: trade, p_market: area }));
/** `first` is the holder the buyer was shown; the database refuses if that changed. */
export const sendRequest = ({ league, trade, area }: Target, details: string, first: string | null) => ask<string>(
    supabase.rpc('send_request', { p_league: league, p_trade: trade, p_market: area, p_details: details, p_first: first as string }));
export const expressInterest = (id: string, note: string) => ask<void>(supabase.rpc('express_interest', { p_request: id, p_note: note }));
export const withdrawInterest = (id: string) => ask<void>(supabase.rpc('withdraw_interest', { p_request: id }));
export const answerFollowUp = (id: string, answer: 'yes' | 'no' | 'looking', member?: string) => ask<void>(supabase.rpc('answer_follow_up', { p_request: id, p_answer: answer, p_member: member }));
export const closeRequest = (id: string, outcome: Outcome, member?: string) => ask<void>(supabase.rpc('close_request', { p_request: id, p_outcome: outcome, p_member: member }));
