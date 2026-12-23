import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { createMember, type Member, type NewMember } from './members';
import { STACK } from './stack';

export { expect };
export type { Member, Page };
export * from './members';
export { job, q, rows, sql } from './db';
export { codeFor, mailTo } from './mail';

interface OpenOptions {
    theme?: 'dark' | 'light';
    timezone?: string;
    /** With coins and confetti. Without it the browser asks for reduced motion: the same screens, sooner and calmer. */
    motion?: boolean;
}

interface Tools {
    /** Makes a member of their own for this test. */
    member: (options?: NewMember) => Promise<Member>;
    /** Opens a page signed in as this member, in a browser of their own. Without a member: signed out. */
    open: (member: Member | null, path?: string, options?: OpenOptions) => Promise<Page>;
}

const THEME = 'theme-preference';
/** supabase-js names its entry after the first part of the host. */
const SESSION = `sb-${new URL(STACK.supabase).hostname.split('.')[0]}-auth-token`;

export const test = base.extend<Tools>({
    member: async ({}, give) => { await give(createMember); },
    open: async ({ browser, baseURL }, give, info) => {
        const contexts: BrowserContext[] = [];
        const names: string[] = [];
        const problems: string[] = [];
        const checks: Promise<void>[] = [];
        await give(async (member, path = '/', { theme = 'dark', timezone, motion = false } = {}) => {
            const context = await browser.newContext({
                colorScheme: theme,
                reducedMotion: motion ? 'no-preference' : 'reduce',
                ...(timezone ? { timezoneId: timezone } : {}),
                storageState: {
                    cookies: [],
                    origins: [{ origin: baseURL!, localStorage: [{ name: THEME, value: theme }, ...(member ? [{ name: SESSION, value: JSON.stringify(member.session) }] : [])] }],
                },
            });
            const who = member?.first ?? 'signed out';
            contexts.push(context);
            names.push(who.replace(' ', '-'));
            await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
            const page = await context.newPage();
            page.on('pageerror', error => problems.push(`${who}, ${page.url()}: ${error.message}`));
            page.on('response', response => checks.push((async () => {
                if (response.status() < 500 || response.url().includes('/api/backup/')) return; // no backup storage on this Mac
                const line = `${who}: ${response.status()} from ${response.request().method()} ${response.url()}`;
                // A database that ran out of time says how busy the computer is. It is noted in the report;
                // if it hurt the flow, the flow fails by itself. HEAD answers have no text to look at, and the
                // text of an answer to a page that is gone may never come.
                const text = await Promise.race([response.text().catch(() => ''), new Promise<string>(done => setTimeout(done, 3000, ''))]);
                if (text.includes('57014') || response.request().method() === 'HEAD') info.annotations.push({ type: 'out of time', description: line });
                else problems.push(line);
            })()));
            await page.goto(path);
            return page;
        });
        await Promise.all(checks);
        // One recording for each browser of a failed test. Playwright's own `trace` option puts them
        // together in one file, and with many pages that ran into the time limit after every failure.
        const failed = info.status !== info.expectedStatus;
        await Promise.all(contexts.map(async (context, index) => {
            const path = failed ? info.outputPath(`trace-${index + 1}-${names[index]}.zip`) : undefined;
            await context.tracing.stop({ path });
            if (path) await info.attach('trace', { path, contentType: 'application/zip' });
            await context.close();
        }));
        // A flow can look right while something behind it broke.
        expect(problems, 'errors in the page or from the server').toEqual([]);
    },
});

/** The post with this title in a feed or on its page. */
export const post = (page: Page, title: string) => page.getByRole('article').filter({ hasText: title });

/** A comment by this member is on the page and stored. It shows before it is stored, so a page left too early loses it. */
export async function commentSaved(page: Page, text: string) {
    await expect(page.getByRole('paragraph').filter({ hasText: text }).first()).toBeVisible();
    await expect(page.getByText('Posting…')).toHaveCount(0);
}

/** Finds a post in a feed, further down too: other tests write posts at the same time, and a feed draws only what is near the screen. */
export async function seePost(page: Page, title: string) {
    await expect(async () => {
        if (!await post(page, title).isVisible()) await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        await expect(post(page, title)).toBeVisible({ timeout: 2000 });
    }).toPass();
}

/** The number in the top bar. */
export const points = (page: Page) => page.getByRole('link', { name: /points, \d+ day streak/ }).first();

/** Opens the three dots and chooses. */
export async function choose(page: Page, menu: ReturnType<Page['getByRole']>, item: string | RegExp) {
    await menu.click();
    await page.getByRole('menuitem', { name: item }).click();
}

/** Closes what celebrates over the whole page, now and later in the test. Small cards cover nothing and stay. */
export async function skipCelebrations(page: Page) {
    await page.addLocatorHandler(page.locator('[data-reward=ceremony], [data-reward=achievement]').first(), () => page.keyboard.press('Escape'), { noWaitAfter: true });
}
