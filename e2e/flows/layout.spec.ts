import { expect, test } from '../support/test';

const PAGES = ['/', '/directory', '/contacts', '/requests', '/alerts', '/me', '/leagues', '/leagues/sflbl', '/classrooms', '/calendar', '/leaderboard', '/library', '/how-it-works', '/profile', '/settings'];

// docs/DESIGN.md §5: one page width. Going from page to page, nothing moves sideways.
test('every page stands on the same edges as the top bar @phone', async ({ member, open }) => {
    const page = await open(await member({ name: 'Edge' }), '/');
    for (const path of PAGES) {
        await page.goto(path);
        const frames = page.locator('main .max-w-page');
        await expect(frames.first(), path).toBeVisible();
        await expect(async () => {
            const bar = (await page.locator('header .max-w-page').first().boundingBox())!;
            for (const frame of await frames.all()) {
                const box = (await frame.boundingBox())!;
                expect(Math.abs(box.x - bar.x), `${path}: left edge`).toBeLessThanOrEqual(1);
                expect(Math.abs(box.width - bar.width), `${path}: width`).toBeLessThanOrEqual(1);
            }
        }).toPass({ timeout: 10_000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path}: fits the screen`).toBe(true);
    }
});
