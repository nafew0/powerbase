import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Database } from '../../../src/types/database';
import type { Answers, Choices } from '@/features/join/steps';
import { supabase } from './client';

/** Changes when the terms text changes. The final text is due before launch (P11). */
export const TERMS_VERSION = 'draft-2026-12';

export async function sendCode(email: string): Promise<void> {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw error;
}

export async function verifyCode(email: string, token: string): Promise<void> {
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
}

export async function verifyFactor(factorId: string, code: string): Promise<void> {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) throw error;
}

export async function loadChoices(): Promise<Choices> {
    const { data, error } = await supabase.rpc('join_choices');
    if (error || !data) throw error ?? new Error('No leagues returned');
    const result = data as unknown as Partial<Choices>;
    return { leagues: result.leagues ?? [], trades: result.trades ?? [], markets: result.markets ?? [] };
}

export async function submitJoin(answers: Answers, invited: boolean, source: string | null): Promise<void> {
    // The generated types arrive with the next database merge.
    const accepted = await supabase.rpc('accept_terms' as never, { p_version: TERMS_VERSION } as never);
    if (accepted.error) throw accepted.error;
    const offering = answers.intent !== 'find';
    // SQL accepts null here; the generated signature does not say so.
    const args = {
        p_name: answers.name.trim(), p_avatar: answers.avatar, p_intent: answers.intent, p_leagues: answers.leagues,
        p_trade: offering ? answers.trade : null, p_market: offering ? answers.market : null,
        p_contribution: answers.value.trim(), p_heard: answers.heard.trim(), p_source: invited ? null : source,
    };
    const { error } = await supabase.rpc('submit_join', args as Database['public']['Functions']['submit_join']['Args']);
    if (error) throw error;
}

export async function memberStatus(userId: string) {
    const { data } = await supabase.from('profiles').select('member_status').eq('id', userId).maybeSingle();
    return data?.member_status ?? null;
}

const SOURCE = 'join-source';

/** The QR code's source must survive the trip to the mail app and back. */
export const joinSource = {
    save: (code: string) => AsyncStorage.setItem(SOURCE, code.trim().toLowerCase()),
    read: () => AsyncStorage.getItem(SOURCE),
    clear: () => AsyncStorage.removeItem(SOURCE),
};
