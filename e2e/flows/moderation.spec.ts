import type { Page } from '@playwright/test';
import { choose, expect, points, post, test, unique, writePost } from '../support/test';

/** One reported thing in the admin's list: the card with these words. */
const item = (page: Page, text: string) => page.locator('.card').filter({ hasText: text });
async function decide(page: Page, text: string, button: string, reason: string, confirm = button) {
    await item(page, text).getByRole('button', { name: button, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Reason/).fill(reason);
    await dialog.getByRole('button', { name: confirm, exact: true }).click();
    await expect(dialog).toBeHidden();
}

test('report, hide with the points back, show again, warn @phone', async ({ member, open }) => {
    test.slow();
    const [noah, ella, dylan] = await Promise.all([member({ name: 'Noah' }), member({ name: 'Ella' }), member({ name: 'Dylan', role: 'admin' })]);
    const word = unique(), title = `Cheap permits ${word}`;
    const reasons = [`An advertisement ${word}`, `It was about his own work ${word}`, `Please write about your work ${word}`];
    const { id } = await writePost(noah, title);

    const ellas = await open(ella, `/post/${id}`);
    await choose(ellas, ellas.getByRole('button', { name: 'Post menu' }), 'Report post');
    const report = ellas.getByRole('dialog');
    await report.getByRole('radio', { name: 'Spam or advertising' }).check();
    await report.getByLabel(/Anything the admins should know/).fill('He writes this every day.');
    await report.getByRole('button', { name: 'Send report' }).click();
    await expect(report.getByText(`${noah.name} is not told who reported it.`, { exact: false })).toBeVisible();

    const noahs = await open(noah);
    await expect(points(noahs)).toHaveAccessibleName(/^5 points/);

    const admin = await open(dylan, '/admin/reports');
    await expect(item(admin, title).getByText('He writes this every day.')).toBeVisible();
    await decide(admin, title, 'Hide post', reasons[0], 'Hide');
    await expect(admin.getByText('Hidden, and the points are taken back.')).toBeVisible();
    await expect(points(noahs)).toHaveAccessibleName(/^0 points/);
    await ellas.reload();
    await expect(ellas.getByRole('heading', { name: 'Post not found', exact: true })).toBeVisible();
    await noahs.goto(`/post/${id}`);
    await expect(noahs.getByText('An admin hid this post.', { exact: false })).toBeVisible();

    await admin.getByRole('tab', { name: 'Handled' }).click();
    await decide(admin, title, 'Show again', reasons[1]);
    await expect(points(noahs)).toHaveAccessibleName(/^5 points/);
    await ellas.reload();
    await expect(ellas.getByRole('heading', { name: title })).toBeVisible();

    await decide(admin, title, 'Warn', reasons[2], 'Send warning');
    await noahs.goto('/alerts');
    await expect(noahs.getByText(reasons[2])).toBeVisible();
    // Everything is written down.
    await item(admin, title).getByRole('link', { name: 'See their record' }).click();
    await expect(admin.getByRole('button', { name: 'Show everyone' })).toBeVisible();
    for (const reason of reasons) await expect(admin.getByText(reason)).toBeVisible();
});

test('a removed member reads why, and is out at once @phone', async ({ member, open }) => {
    const [omar, dylan] = await Promise.all([member({ name: 'Omar' }), member({ name: 'Dylan', role: 'admin' })]);
    const omars = await open(omar);
    await expect(omars.getByRole('heading', { name: 'Welcome back, Omar' })).toBeVisible();

    const admin = await open(dylan, '/admin/users');
    await admin.getByLabel('Search by name or username').fill(omar.username);
    await admin.getByRole('button', { name: `Actions for ${omar.name}` }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Remove or suspend' }).click();
    const dialog = admin.getByRole('dialog', { name: `Remove ${omar.name}?` });
    await dialog.getByRole('button', { name: 'For good' }).click();
    await dialog.getByLabel('Reason').fill('Asked three members for cash.');
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(dialog).toBeHidden();
    const row = admin.getByRole('row').filter({ hasText: omar.name });
    await expect(row.getByText('Removed')).toBeVisible();

    for (const path of ['/', '/directory', '/admin']) {
        await omars.goto(path);
        await expect(omars.getByRole('heading', { name: 'You cannot open PowerBase right now' })).toBeVisible();
    }
    await expect(omars.getByText('Asked three members for cash.')).toBeVisible();
    await expect(omars.getByRole('link', { name: 'Delete my account' })).toBeVisible();
    // The database is closed too, not only the pages.
    expect((await omar.api.from('posts').select('id').limit(1)).data ?? []).toEqual([]);

    await admin.getByRole('button', { name: `Actions for ${omar.name}` }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Let back in' }).click();
    await expect(row.getByText('Active')).toBeVisible();
    await omars.goto('/');
    await expect(omars.getByRole('heading', { name: 'Welcome back, Omar' })).toBeVisible();
});

test('a blocked word stops a post and says which one', async ({ member, open }) => {
    const [noah, dylan] = await Promise.all([member({ name: 'Noah' }), member({ name: 'Dylan', role: 'admin' })]);
    const word = `zz${unique()}`, title = `About ${unique()}`;
    const admin = await open(dylan, '/admin/reports?tab=words');
    await admin.getByLabel('Word or short phrase to block').fill(word);
    await admin.getByRole('button', { name: 'Add', exact: true }).click();
    const allow = admin.getByRole('button', { name: `Allow “${word}” again` });
    await expect(allow).toBeVisible();

    const page = await open(noah);
    await page.getByRole('button', { name: 'Write something...' }).click();
    const form = page.getByRole('dialog', { name: 'New post' });
    await form.getByLabel('Title').fill(title);
    await form.getByRole('textbox', { name: /What would you like to share/ }).fill(`Buy ${word.toUpperCase()} from me.`);
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(form.getByRole('alert')).toContainText(word);
    await allow.click();
    await expect(allow).toHaveCount(0);
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(post(page, title)).toBeVisible();
});
