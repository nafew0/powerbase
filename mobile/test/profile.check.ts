import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { constellation, MOST_STARS, places, SKY } from '../src/features/contacts/sky.ts';
import * as mine from '../src/features/profile/links.ts';

// The web's own functions, without its React and Supabase imports.
async function web(): Promise<typeof mine> {
    const source = readFileSync(new URL('../../src/features/profile-business/business.ts', import.meta.url), 'utf8');
    const from = (start: string, end?: string) => source.slice(source.indexOf(start), end ? source.indexOf(end) : undefined);
    const code = `${from('export const SOCIAL_SITES', 'export interface FullProfile')}\nexport interface UnlockProgress { unlocked: boolean; days_left: number; points_left: number }\n${from('const SITE_HOST')}`;
    const { stripTypeScriptTypes } = await import('node:module');
    return import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(code))}`);
}

test('links are read the same way as on the web', async () => {
    const theirs = await web();
    const inputs = ['', ' maya ', '@maya.reyes', 'instagram.com/maya', 'https://www.instagram.com/maya/', 'http://facebook.com/maya?x=1', 'instagram.com', 'instagram.com/', 'https://evil.example/instagram.com', 'https://user@instagram.com/x', 'javascript:alert(1)', 'ftp://x.com/a', 'x.com/maya', 'youtu.be/abc', 'm.me/maya', 'messenger.com/t/1', 'two words', 'maya.com', 'https://instagram.com.evil.example/a', 'https://WWW.TikTok.com/@maya', 'localhost', '1.2.3.4/x', 'linkedin.com/in/maya#top'];
    for (const site of mine.SOCIAL_SITES) for (const input of inputs) assert.equal(mine.toSocialLink(site, input), theirs.toSocialLink(site, input), `${site}: ${input}`);
    for (const input of inputs) assert.equal(mine.toMessengerLink(input), theirs.toMessengerLink(input), `messenger: ${input}`);
    // One difference on purpose: "@name" is not a website here.
    for (const input of inputs.filter(text => !text.startsWith('@'))) assert.equal(mine.toHttps(input)?.hostname ?? null, theirs.toHttps(input)?.hostname ?? null, `https: ${input}`);
    for (const input of ['', '+1 305 555 0134', '305 555 0134', '+880 1711-000000', '+0123', '+1 (305) 555.0134']) assert.equal(mine.toWhatsApp(input), theirs.toWhatsApp(input), input);
    for (const days_left of [0, 1, 7]) for (const points_left of [0, 1, 75, 90]) {
        const progress = { unlocked: false, days_left, points_left };
        assert.equal(mine.progressText(progress), theirs.progressText(progress));
        assert.equal(mine.progressValue(progress), theirs.progressValue(progress));
    }
});

test('everyone in the sky has room', () => {
    for (const [width, height] of [[320, 260], [390, 400], [430, 520]]) {
        const { at, middle, scale } = places(SKY.most, width, height);
        for (const [i, a] of at.entries()) {
            assert.ok(a.x > 20 * scale && a.x < width - 20 * scale && a.y > 20 * scale && a.y < height, `inside ${width}`);
            for (const b of [...at.slice(i + 1), middle]) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 58 * scale, `apart ${width} ${i}`);
        }
    }
});

test('a constellation for any number of friends', () => {
    assert.equal(constellation(0, 390).line, '');
    for (let n = 1; n <= MOST_STARS; n++) {
        const { stars, line } = constellation(n, 390);
        assert.equal(stars.length, n);
        assert.ok(stars.every(star => line.includes(`${star.x} ${star.y}`)), `all joined, ${n}`);
        assert.doesNotMatch(line, /undefined|NaN/);
    }
});
