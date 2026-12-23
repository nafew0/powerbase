import type { Page } from '@playwright/test';
import { choose, done, expect, post, test, unique, writePost, type Member } from '../support/test';
import { picture } from '../support/files';

const send = async (page: Page, text: string) => {
    await page.getByLabel('Message', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Send message' }).click();
};
const say = (from: Member, to: Member, content: string) => done(from.api.from('messages').insert({ sender_id: from.id, recipient_id: to.id, content }).select('id').single());

test('two members chat live, with a photo and read marks @phone', async ({ member, open }) => {
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const mayas = await open(maya, `/profile/${arif.username}`);
    await mayas.getByRole('link', { name: `Message ${arif.name}` }).click();
    await expect(mayas.getByText(`Say hello to ${arif.name}.`, { exact: false })).toBeVisible();
    await send(mayas, 'Could you film our first morning?');
    await expect(mayas.getByText(/· Sent/)).toBeVisible();

    // The other side: a count in the top bar, the chat in the list, the message in the chat.
    const arifs = await open(arif);
    await arifs.getByRole('link', { name: 'Messages, 1 unread' }).click();
    await arifs.getByRole('button', { name: new RegExp(maya.name) }).click();
    const log = arifs.getByRole('log', { name: 'Messages' });
    await expect(log.getByText('Could you film our first morning?')).toBeVisible();
    await expect(mayas.getByText(/· Read/)).toBeVisible();

    await send(arifs, 'Yes, on Thursday at six.');
    await expect(mayas.getByRole('log', { name: 'Messages' }).getByText('Yes, on Thursday at six.')).toBeVisible();

    await mayas.locator('input[type=file]').setInputFiles(picture('the-oven.png'));
    await expect(mayas.getByRole('list', { name: 'Photos to send' })).toBeVisible();
    await mayas.getByRole('button', { name: 'Send message' }).click();
    const photo = log.getByRole('img', { name: 'the-oven.png' });
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('unread messages count up live and go away when read', async ({ member, open }) => {
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const page = await open(maya);
    await expect(page.getByRole('link', { name: 'Messages', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Write something...' })).toBeVisible();
    await say(arif, maya, 'Are you there?');
    await expect(page.getByRole('link', { name: 'Messages, 1 unread' })).toBeVisible();
    await say(arif, maya, 'I am outside.');
    await expect(page.getByRole('link', { name: 'Messages, 2 unread' })).toBeVisible();
    await page.goto(`/messages/${arif.id}`);
    await expect(page.getByRole('log').getByText('I am outside.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Messages', exact: true })).toBeVisible();
});

test('a new chat starts from a search', async ({ member, open }) => {
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const page = await open(maya, '/messages');
    await page.getByRole('button', { name: 'New message' }).first().click();
    await page.getByLabel('Search for a member').fill(arif.name);
    await page.getByRole('dialog', { name: 'New message' }).getByRole('button', { name: new RegExp(arif.name) }).click();
    await expect(page).toHaveURL(new RegExp(`/messages/${arif.id}$`));
    await send(page, 'Hello from the search.');
    await expect(page.getByRole('region', { name: 'Chats' }).getByText('Hello from the search.')).toBeVisible();
});

test('one message can be reported, with only its neighbours for the admin', async ({ member, open }) => {
    const [ben, omar, dylan] = await Promise.all([member({ name: 'Ben' }), member({ name: 'Omar' }), member({ name: 'Dylan', role: 'admin' })]);
    const word = unique();
    await say(ben, omar, `An old secret ${word}`);
    await say(ben, omar, 'Can you send a contract?');
    await say(omar, ben, 'Contracts are slow.');
    await say(omar, ben, `Pay in cash today ${word}`);
    const page = await open(ben, `/messages/${omar.id}`);
    await choose(page, page.getByRole('button', { name: 'Message menu' }).last(), 'Report message');
    const report = page.getByRole('dialog');
    await report.getByRole('radio', { name: 'Scam or fraud' }).check();
    await report.getByRole('button', { name: 'Send report' }).click();
    await expect(report.getByText('Thank you. An admin will look at it.', { exact: false })).toBeVisible();

    const admin = await open(dylan, '/admin/reports');
    await expect(admin.getByText(`Pay in cash today ${word}`)).toBeVisible();
    await expect(admin.getByText(`An old secret ${word}`)).toHaveCount(0);
});

test('a block hides two members from each other everywhere, until it is taken back @phone', async ({ member, open }) => {
    test.slow();
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const word = unique(), mine = `Maya writes ${word}`, theirs = `Arif writes ${word}`;
    await writePost(maya, mine);
    const { id } = await writePost(arif, theirs);
    await say(arif, maya, `Hello ${word}`);

    const mayas = await open(maya, `/messages/${arif.id}`);
    await expect(mayas.getByRole('log').getByText(`Hello ${word}`)).toBeVisible();
    await choose(mayas, mayas.getByRole('button', { name: `${arif.name}: menu` }), `Block ${arif.name}`);
    await mayas.getByRole('dialog').getByRole('button', { name: 'Block', exact: true }).click();
    await expect(mayas).toHaveURL(/\/messages$/);
    await expect(mayas.getByRole('region', { name: 'Chats' }).getByText(arif.name)).toHaveCount(0);

    const arifs = await open(arif);
    for (const [page, own, other, person] of [[arifs, theirs, mine, maya], [mayas, mine, theirs, arif]] as const) {
        await page.goto('/');
        await expect(post(page, own)).toBeVisible();
        await expect(post(page, other)).toHaveCount(0);
        await page.goto(`/profile/${person.username}`);
        await expect(page.getByRole('heading', { name: 'This profile is not available', exact: true })).toBeVisible();
        await page.goto(`/messages/${person.id}`);
        await expect(page.getByText('This chat is not available.', { exact: false })).toBeVisible();
    }
    await mayas.goto(`/post/${id}`);
    await expect(mayas.getByRole('heading', { name: 'Post not found', exact: true })).toBeVisible();

    await mayas.goto('/settings?tab=privacy');
    await mayas.getByRole('button', { name: `Unblock ${arif.name}` }).click();
    await expect(mayas.getByText('You have not blocked anyone', { exact: false })).toBeVisible();
    await mayas.goto(`/messages/${arif.id}`);
    await expect(mayas.getByRole('log').getByText(`Hello ${word}`)).toBeVisible();
    await arifs.goto('/');
    await expect(post(arifs, mine)).toBeVisible();
});
