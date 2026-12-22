// Decides which part of the app a person may see. The database enforces the
// same rules; this only picks the screen. Tested in test/session.check.ts.

export type Access =
    | 'loading'
    | 'offline' // could not reach the server on first load
    | 'update' // this app version is too old
    | 'signedOut'
    | 'factor' // two-factor code needed
    | 'paused' // suspended by an admin
    | 'form' // has not applied yet
    | 'waiting'
    | 'declined'
    | 'welcome' // invited, still has to fill in the short welcome
    | 'member';

export interface ProfileFacts {
    role: string | null;
    member_status: 'pending' | 'approved' | 'declined';
    is_banned: boolean | null;
    ban_expires_at: string | null;
    invited_at: string | null;
    welcome_completed_at: string | null;
}

export function accessFor(profile: ProfileFacts, applied: boolean, now = Date.now()): Access {
    if (profile.is_banned && (!profile.ban_expires_at || Date.parse(profile.ban_expires_at) > now)) return 'paused';
    const staff = ['admin', 'superadmin', 'moderator'].includes(profile.role ?? '');
    if (staff || profile.member_status === 'approved') {
        return profile.invited_at && !profile.welcome_completed_at && !staff ? 'welcome' : 'member';
    }
    if (profile.member_status === 'declined') return 'declined';
    return applied ? 'waiting' : 'form';
}

/** True when `version` is older than `minimum` ("1.4.0" style). */
export function isOlder(version: string, minimum: string): boolean {
    const [a, b] = [version, minimum].map(v => v.split('.').map(part => Number.parseInt(part, 10) || 0));
    for (let i = 0; i < 3; i++) {
        if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
    }
    return false;
}
