import { expect, newTrade, post, seePost, skipCelebrations, sql, q, test, unique, writePost } from '../support/test';

// A new member does the six steps the way the checklist sends them, one link after the other.
test('the six steps, each from its link on Me @phone', async ({ member, open }) => {
    test.slow();
    const word = unique();
    const { trade, area } = await newTrade();
    const [rita, noah, ella, sara] = await Promise.all([
        member({ name: 'Rita' }), member({ name: 'Noah', listing: { trade, area } }), member({ name: 'Ella' }), member({ name: 'Sara' }),
    ]);
    for (const writer of [noah, ella, sara]) await writePost(writer, `${writer.first} asks ${word}`, { content: 'What would you do first in my place?' });

    const page = await open(rita, '/me');
    await skipCelebrations(page);
    const list = page.locator('#checklist');
    const step = async (name: RegExp) => {
        await page.goto('/me');
        await list.getByRole('link', { name }).click();
    };
    const count = async (n: number) => {
        await expect.poll(() => sql(`SELECT count(*) FROM checklist_progress WHERE user_id = ${q(rita.id)}`)).toBe(String(n));
        await page.goto('/me');
        await expect(list.getByText(`${n} of 6`)).toBeVisible();
    };
    await expect(list.getByText('0 of 6')).toBeVisible();

    await test.step('say hello on the welcome post', async () => {
        await step(/Say hello on the welcome post/);
        await expect(page.getByText('Welcome post', { exact: true })).toBeVisible();
        await page.getByLabel('Write a comment').fill('Hello, I am Rita from Miami and I bake bread.');
        await page.getByRole('button', { name: 'Post', exact: true }).click();
        await count(1);
    });
    await test.step('fill in the listing', async () => {
        await step(/Fill in your basic listing/);
        const form = page.getByRole('dialog', { name: 'Your listing' });
        await form.getByRole('button', { name: 'I offer services' }).click();
        await form.getByLabel('Trade').selectOption(trade);
        await form.getByLabel('Main area').selectOption(area);
        await form.getByLabel(/What do you offer/).fill('Bread for cafés, every morning');
        await form.getByRole('button', { name: 'Save listing' }).click();
        await expect(form).toBeHidden();
        await expect(page.getByText('Bread for cafés, every morning')).toBeVisible();
        await count(2);
    });
    await test.step('introduce yourself', async () => {
        await step(/Introduce yourself in a post/);
        const form = page.getByRole('dialog', { name: 'New post' });
        await form.getByLabel('Title').fill(`Rita bakes ${word}`);
        await form.getByRole('textbox', { name: /What would you like to share/ }).fill('I start at three in the morning, so call me after noon.');
        await form.getByRole('button', { name: 'Post', exact: true }).click();
        await expect(post(page, `Rita bakes ${word}`)).toBeVisible();
        await count(3);
    });
    await test.step('comment on posts by three members', async () => {
        await step(/Comment on posts by three members/);
        for (const writer of [noah, ella, sara]) {
            await seePost(page, `${writer.first} asks ${word}`);
            const card = post(page, `${writer.first} asks ${word}`);
            await card.getByRole('button', { name: 'Comment', exact: true }).click();
            await card.getByLabel('Write a comment').fill('I would start with the oven and the lease.');
            await card.getByRole('button', { name: 'Post', exact: true }).click();
            await expect(card.getByRole('paragraph').filter({ hasText: 'I would start with the oven and the lease.' })).toBeVisible();
            await expect(card.getByText('Posting…')).toHaveCount(0);
        }
        await count(4);
    });
    await test.step('save a contact', async () => {
        await step(/Save your first contact/);
        await page.getByLabel('Search the directory').fill(noah.name);
        await page.getByRole('button', { name: `Save ${noah.name}` }).click();
        await expect(page.getByRole('button', { name: `${noah.name} is saved. Remove` })).toBeVisible();
        await count(5);
    });
    await test.step('read the rules', async () => {
        await step(/Read the community rules/);
        await page.getByRole('button', { name: /I have read the rules/ }).click();
        await expect.poll(() => sql(`SELECT count(*) FROM checklist_progress WHERE user_id = ${q(rita.id)}`)).toBe('6');
        await expect.poll(() => sql(`SELECT count(*) FROM achievements WHERE user_id = ${q(rita.id)} AND key = 'checklist_complete'`)).toBe('1');
    });
});
