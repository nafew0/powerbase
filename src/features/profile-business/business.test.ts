import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase', () => ({ supabase: {} }));
import { progressText, progressValue, toHttps, toMessengerLink, toSocialLink, toWhatsApp } from './business';

describe('business profile links', () => {
    it('turns names and links into https links', () => {
        expect(toSocialLink('instagram', '@arif.films')).toBe('https://www.instagram.com/arif.films');
        expect(toSocialLink('tiktok', 'arif')).toBe('https://www.tiktok.com/@arif');
        expect(toSocialLink('x', 'http://x.com/arif')).toBe('https://x.com/arif');
        expect(toSocialLink('linkedin', 'www.linkedin.com/in/arif')).toBe('https://www.linkedin.com/in/arif');
        expect(toSocialLink('x', '  ')).toBe('');
    });
    it('refuses another site, a script and an address without a page', () => {
        expect(toSocialLink('instagram', 'https://example.com/arif')).toBeNull();
        expect(toSocialLink('instagram', 'https://instagram.com.example.com/arif')).toBeNull();
        expect(toSocialLink('facebook', 'javascript:alert(1)')).toBeNull();
        expect(toSocialLink('instagram', 'https://instagram.com')).toBeNull();
        expect(toHttps('not a site')).toBeNull();
        expect(toHttps('ftp://example.com')).toBeNull();
        expect(toHttps('example.com')?.href).toBe('https://example.com/');
    });
    it('reads WhatsApp and Messenger', () => {
        expect(toWhatsApp('+1 (305) 555-0134')).toBe('+13055550134');
        expect(toWhatsApp('305 555 0134')).toBeNull();
        expect(toMessengerLink('arif.khan')).toBe('https://m.me/arif.khan');
        expect(toMessengerLink('m.me/arif')).toBe('https://m.me/arif');
        expect(toMessengerLink('https://example.com/arif')).toBeNull();
    });
});

describe('unlock progress', () => {
    const at = (days_left: number, points_left: number) => ({ unlocked: false, days_left, points_left });
    it('says exactly what is left', () => {
        expect(progressText(at(0, 18))).toBe('18 points to go');
        expect(progressText(at(1, 1))).toBe('1 point and 1 day to go');
        expect(progressText(at(0, 0))).toBe('opening within the hour');
    });
    it('counts days and points equally', () => {
        expect(progressValue(at(7, 75))).toBe(0);
        expect(progressValue(at(0, 0))).toBe(1);
        expect(progressValue(at(0, 75))).toBe(0.5);
    });
});
