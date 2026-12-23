import AxeBuilder from '@axe-core/playwright';
import { done, expect, newTrade, test, writeComment, writePost, type Member, type Page } from '../support/test';

// axe on every main screen, Night and Day. A serious or critical finding fails:
// too little contrast, a button without a name, a field without a label.
// Reward cards come and go, so they are left out.

/** Something that fades in is pale for a moment, and that is not a finding. */
const settled = (page: Page) => page.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().filter(one => one.effect?.getComputedTiming().endTime !== Infinity).map(one => one.finished.catch(() => undefined))),
    new Promise(done => setTimeout(done, 3000)),
]).then(() => undefined));

async function findings(page: Page) {
    await settled(page);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('[data-reward]').analyze();
    return violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .flatMap(({ id, help, nodes }) => nodes.map(node => `${id} (${help}): ${node.target.join(' ')}\n      ${node.html.slice(0, 160)}`));
}

async function scan(page: Page, where: string) {
    await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0);
    let bad = await findings(page);
    // A second look, because data can arrive in the middle of the first one. A real finding is still there.
    if (bad.length) bad = await findings(page);
    expect.soft(bad, `${where}\n${bad.join('\n')}`).toEqual([]);
}

/** Opens each page, waits for its title, and scans it. */
async function scanAll(page: Page, paths: string[]) {
    for (const path of paths) {
        await test.step(path, async () => {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
            await scan(page, path);
        });
    }
}

/** A member with something on every page: a post with an answer, a chat, a saved contact, a request. */
async function busyMember(member: (options?: object) => Promise<Member>) {
    const { ids, trade, area } = await newTrade();
    const [maya, arif] = await Promise.all([
        member({ name: 'Maya', listing: { intent: 'both', trade, area, phone: '(305) 555-0101' } }),
        member({ name: 'Arif', fullProfile: true, listing: { trade, area, phone: '(305) 555-0134' } }),
    ]);
    const { id: post } = await writePost(maya, 'A morning before opening');
    await writeComment(arif, post, 'Could I film the first batch of bread?');
    await done(arif.api.from('messages').insert({ sender_id: arif.id, recipient_id: maya.id, content: 'Shall we say Thursday?' }).select('id').single());
    await done(maya.api.rpc('save_contact', { p_contact: arif.id, p_note: 'Met at the market' }).select());
    const request = await done(maya.api.rpc('send_request', { p_league: ids.league, p_trade: ids.trade, p_market: ids.area, p_details: 'A short film for my café.', p_first: null as unknown as string }));
    await done(arif.api.rpc('express_interest', { p_request: request, p_note: 'I am free that week.' }).select());
    return { maya, arif, post, request };
}

// Colours are the same at every size, so the phone scans its own layouts in Day only.
for (const [theme, name, phone] of [['dark', 'Night', ''], ['light', 'Day', ' @phone']] as const) {
    test.describe(`axe, ${name}`, () => {
        test.beforeEach(() => { test.setTimeout(300_000); });

        test(`feed, post, chat, profile and people${phone}`, async ({ member, open }) => {
            const { maya, arif, post } = await busyMember(member);
            const page = await open(maya, '/', { theme });
            await scanAll(page, ['/', `/post/${post}`, '/messages', '/profile', `/profile/${arif.username}`, '/directory', '/contacts', '/alerts']);
            await page.goto(`/messages/${arif.id}`);
            await expect(page.getByRole('log').getByText('Shall we say Thursday?')).toBeVisible();
            await scan(page, 'an open chat');
        });

        test(`requests, points, leagues, library, calendar and settings${phone}`, async ({ member, open }) => {
            const { maya, request } = await busyMember(member);
            const page = await open(maya, '/', { theme });
            await scanAll(page, ['/requests?tab=new', '/requests?tab=mine', `/requests/${request}`, '/me', '/leaderboard', '/leagues', '/leagues/sflbl', '/classrooms', '/classrooms/sales-basics', '/calendar',
                '/library', '/library/rules', '/how-it-works', '/settings', '/settings?tab=account', '/settings?tab=notifications', '/settings?tab=privacy']);
        });

        test(`forms and dialogs${phone}`, async ({ member, open }) => {
            const { maya, arif, post } = await busyMember(member);
            const page = await open(maya, '/?compose=1', { theme });
            await expect(page.getByRole('dialog', { name: 'New post' }).getByRole('textbox', { name: /What would you like/ })).toBeVisible();
            await scan(page, 'the composer');
            await page.goto('/profile?edit=listing');
            await expect(page.getByRole('dialog', { name: 'Your listing' })).toBeVisible();
            await scan(page, 'the listing form');
            await page.goto(`/profile/${arif.username}`);
            await page.getByRole('button', { name: `${arif.name}: menu` }).click();
            await page.getByRole('menuitem', { name: 'Report member' }).click();
            await expect(page.getByRole('dialog')).toBeVisible();
            await scan(page, 'the report form');
            await page.goto(`/post/${post}`);
            await page.getByRole('button', { name: 'Choose a reaction' }).first().press('Enter');
            await expect(page.getByRole('group', { name: 'Reactions' })).toBeVisible();
            await scan(page, 'the reactions');
            await page.goto('/');
            await page.getByRole('button', { name: 'Account menu' }).click();
            await scan(page, 'the account menu');
        });

        test(`outside: sign in, join, wait, delete${phone}`, async ({ member, open }) => {
            await scanAll(await open(null, '/login', { theme }), ['/login', '/join', '/delete-account']);
            await scanAll(await open(await member({ name: 'Jules', status: 'applicant' }), '/join', { theme }), ['/join', '/join/library/rules', '/join/how-it-works']);
            const fresh = await open(await member({ name: 'Amina', status: 'new' }), '/join', { theme });
            await expect(fresh.getByRole('heading', { name: 'Tell us your name' })).toBeVisible();
            await scan(fresh, 'the first question');
        });

        test('admin pages', async ({ member, open }) => {
            await busyMember(member);
            const page = await open(await member({ name: 'Dylan', role: 'admin' }), '/admin', { theme });
            await scanAll(page, ['/admin', ...['metrics', 'applications', 'invites', 'qr', 'users', 'leagues', 'badges', 'points', 'points?tab=members', 'week-one', 'requests', 'reports', 'reports?tab=log',
                'reports?tab=words', 'content', 'categories', 'library', 'library/rules', 'announcements', 'backups', 'site-settings'].map(path => `/admin/${path}`)]);
        });
    });
}
