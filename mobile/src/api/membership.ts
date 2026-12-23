import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { accessFor, isOlder, type Access } from '@/session/access';
import { supabase, type Row } from './client';

const FIELDS = 'id, username, display_name, avatar_url, role, member_status, is_banned, ban_reason, ban_expires_at, two_factor_enabled, invited_at, welcome_completed_at';

export type Me = Pick<Row<'profiles'>, 'id' | 'username' | 'display_name' | 'avatar_url' | 'role' | 'member_status' | 'is_banned' | 'ban_reason' | 'ban_expires_at' | 'two_factor_enabled' | 'invited_at' | 'welcome_completed_at'>;
export type Application = Row<'applications'>;

export interface Membership {
    access: Access;
    me: Me | null;
    application: Application | null;
    factorId?: string;
}

async function readProfile(userId: string): Promise<Me | null> {
    const { data, error } = await supabase.from('profiles').select(FIELDS).eq('id', userId).maybeSingle();
    if (error) throw error;
    return data;
}

/**
 * Why an account is paused. Only its owner may read it, through this function;
 * the profile field is empty once the function exists. No answer means no reason.
 */
async function banReason(): Promise<string | null> {
    const { data, error } = await supabase.rpc('my_ban_reason' as never);
    return !error && typeof data === 'string' ? data : null;
}

/** Same order as the web's join page: two-factor, ban, invite, application. */
export async function loadMembership(userId: string): Promise<Membership> {
    // An account with a second step may read nothing, not even its profile, before its code.
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const needsCode = level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2';
    let me = needsCode ? null : await readProfile(userId);
    if (!me) {
        // Also when the second step was added on the web after this phone signed in.
        const { data, error } = await supabase.auth.mfa.listFactors();
        if (error) throw error;
        const factor = data.totp.find(item => item.status === 'verified');
        if (!factor) throw new Error('Your profile could not be loaded.');
        return { access: 'factor', me: null, application: null, factorId: factor.id };
    }
    let access = accessFor(me, false);
    if (access === 'paused') return { access, me: { ...me, ban_reason: (await banReason()) ?? me.ban_reason }, application: null };
    if (access !== 'form' && access !== 'declined') return { access, me, application: null };

    // An open invitation for this email turns the applicant into a member.
    const { data: claimed, error: claimError } = await supabase.rpc('claim_invite');
    if (claimError) throw claimError;
    if (claimed) {
        me = await readProfile(userId);
        if (me) return { access: accessFor(me, false), me, application: null };
    }
    const { data: application, error } = await supabase.from('applications').select('*').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    access = accessFor(me!, Boolean(application));
    return { access, me, application };
}

/** Set by the admins in the web's site settings; empty until they do. */
export async function supportEmail(): Promise<string | null> {
    const { data } = await supabase.from('site_settings').select('value').eq('key', 'support_email').maybeSingle();
    return data?.value?.trim() || null;
}

export async function mustUpdate(): Promise<boolean> {
    const { data } = await supabase.from('site_settings').select('value').eq('key', `mobile_min_version_${Platform.OS}`).maybeSingle();
    return isOlder(Constants.expoConfig?.version ?? '0.0.0', data?.value ?? '0.0.0');
}
