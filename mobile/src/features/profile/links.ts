// The same rules as the web (src/features/profile-business/business.ts), which
// the database checks again. test/profile.check.ts reads both files and fails
// when they answer differently.
export const SOCIAL_SITES = ['instagram', 'facebook', 'linkedin', 'tiktok', 'youtube', 'x'] as const;
export type SocialSite = (typeof SOCIAL_SITES)[number];
export const SOCIAL_LABEL: Record<SocialSite, string> = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' };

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

interface Address { href: string; hostname: string; pathname: string }

/**
 * Reads "example.com/me", "http://…" or "https://…" as an https address; null
 * when it is none. React Native's own URL class is too forgiving for this.
 */
export function toHttps(input: string): Address | null {
    const text = input.trim();
    if (/\s/.test(text) || (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^https?:\/\//i.test(text))) return null;
    const match = /^([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(:\d{1,5})?([/?#].*)?$/i.exec(text.replace(/^https?:\/\//i, ''));
    if (!match) return null;
    const hostname = match[1].toLowerCase();
    const rest = match[3] ?? '/';
    const tail = rest.startsWith('/') ? rest : `/${rest}`;
    return { href: `https://${hostname}${match[2] ?? ''}${tail}`, hostname, pathname: tail.split(/[?#]/)[0] };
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

export interface UnlockProgress { unlocked: boolean; days_left: number; points_left: number }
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
