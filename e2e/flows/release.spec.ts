import { gzipSync } from 'node:zlib';
import { expect, test } from '../support/test';

// The app under test is built the way a release is (e2e/release.env), so these
// tests say which pages a member of the real PowerBase finds, and which not.

const BUDGET = 235_000;

test('the first load stays under 235 kB of JavaScript', async ({ request }) => {
    const html = await (await request.get('/')).text();
    // What the page asks for before it shows anything: the entry file and the shared libraries it names.
    const files = [...new Set([...html.matchAll(/(?:src|href)="(\/[^"]+\.js)"/g)].map(found => found[1]))];
    expect(files.length).toBeGreaterThan(1);
    const sizes = await Promise.all(files.map(async file => [file, gzipSync(await (await request.get(file)).body()).length] as const));
    const total = sizes.reduce((sum, [, size]) => sum + size, 0);
    test.info().annotations.push({ type: 'first load', description: `${(total / 1000).toFixed(1)} kB` });
    expect(total, `gzip bytes of ${sizes.map(([file, size]) => `${file} ${size}`).join(', ')}`).toBeLessThanOrEqual(BUDGET);
});

test('every member page of a release opens @phone', async ({ member, open }) => {
    test.slow();
    const page = await open(await member({ name: 'Maya' }));
    for (const [path, heading] of [
        ['/', /Welcome back, Maya/], ['/directory', 'Directory'], ['/contacts', 'Saved contacts'], ['/requests', 'Requests'], ['/alerts', 'Alerts'], ['/me', 'Your points'],
        ['/leagues', /leagues/i], ['/leagues/sflbl', 'SFLBL'], ['/classrooms', 'Classrooms'], ['/calendar', 'Calendar'], ['/leaderboard', 'Leaderboard'],
        ['/library', 'Library'], ['/library/rules', /rules/i], ['/how-it-works', 'How PowerBase works'], ['/messages', 'Messages'], ['/profile', /Maya/], ['/settings', 'Settings'],
    ] as const) {
        await test.step(path, async () => {
            await page.goto(path);
            await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
            await expect(page.getByRole('alert')).toHaveCount(0);
            // Nothing sticks out sideways
            expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        });
    }
});

test('every admin page of a release opens', async ({ member, open }) => {
    test.slow();
    const page = await open(await member({ name: 'Dylan', role: 'admin' }), '/admin');
    for (const [name, heading] of [
        ['Today', 'Today'], ['Weekly metrics', 'Weekly metrics'], ['Applications', 'Applications'], ['Invites', 'Email invitations'], ['QR codes', 'QR codes'], ['Members', 'Members'],
        ['Leagues & areas', 'Leagues, trades and markets'], ['Badges', 'Badges and verification'], ['Points', 'Points'], ['First weeks', 'First weeks'], ['Requests', 'Service requests'],
        ['Reports', 'Reports'], ['Content', 'Posts and comments'], ['Categories', 'Categories'], ['Library', 'Library'], ['Announcements', 'Announcements'], ['Backups', 'Backups'], ['Site settings', 'Site settings'],
    ]) {
        await test.step(name, async () => {
            await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name, exact: true }).click();
            await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
            // This Mac has no backup storage, and that page says so.
            if (name !== 'Backups') await expect(page.getByText('did not load', { exact: false })).toHaveCount(0);
        });
    }
    await expect(page.getByRole('navigation', { name: 'Admin' }).getByRole('link')).toHaveCount(18);
});

test('no development page, no hidden Roost page, no password sign-up', async ({ member, open }) => {
    const page = await open(await member({ name: 'Dylan', role: 'admin' }));
    for (const path of ['/design-kit', '/explore', '/showcase', '/roadmap', '/live', '/activations', '/upgrade', '/subscription-required', '/nothing-here']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: 'Page not found' }), path).toBeVisible();
    }
    for (const path of ['/admin/subscriptions', '/admin/showcases', '/admin/activations', '/admin/live-room']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: 'Page not found' }), path).toBeVisible();
    }
    const guest = await open(null, '/signup');
    await expect(guest).toHaveURL(/\/login$/);
    await expect(guest.getByRole('button', { name: 'Send code' })).toBeVisible();
    await guest.getByRole('button', { name: 'Use a password' }).click();
    await expect(guest.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(guest.getByRole('link', { name: 'Sign Up' })).toHaveCount(0);
});

test('signed out, every page leads to the sign-in', async ({ open }) => {
    const page = await open(null, '/directory');
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login$/);
});
