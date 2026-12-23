import { choose, done, expect, post, q, seePost, skipCelebrations, sql, test, unique, writeComment, writePost } from '../support/test';
import { picture } from '../support/files';

test('write a post with photos, change it and delete it @phone', async ({ member, open }) => {
    const title = `Opening day ${unique()}`;
    const page = await open(await member({ name: 'Maya' }));
    await skipCelebrations(page);
    await page.getByRole('button', { name: 'Write something...' }).click();
    const form = page.getByRole('dialog', { name: 'New post' });
    await expect(form.getByLabel('League')).not.toHaveValue('');
    await form.getByLabel('Title').fill(title);
    await form.getByRole('textbox', { name: /What would you like to share/ }).fill('Twelve seats and one oven.');
    await form.locator('input[type=file]').setInputFiles([picture('one.png'), picture('two.png', [40, 90, 160])]);
    await expect(form.getByRole('img', { name: 'Photo 2' })).toBeVisible();
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(form).toBeHidden();

    const card = post(page, title);
    await expect(card).toBeVisible();
    await expect(card.getByText('Twelve seats and one oven.')).toBeVisible();
    // Both photos really load. They are private files behind the API.
    const photos = card.locator('button img');
    await expect(photos).toHaveCount(2);
    await expect.poll(() => photos.evaluateAll(list => list.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    await photos.first().click();
    await expect(page.getByRole('dialog').getByRole('img', { name: 'Photo 1 of 2' })).toBeVisible();
    await page.keyboard.press('Escape');

    await choose(page, card.getByRole('button', { name: 'Post menu' }), 'Edit');
    const edit = page.getByRole('dialog', { name: 'Edit post' });
    await edit.getByLabel('Title').fill(`${title}, new hours`);
    await edit.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(card.getByText(`${title}, new hours`)).toBeVisible();
    await expect(card.getByText(/\(edited\)/)).toBeVisible();

    await choose(page, card.getByRole('button', { name: 'Post menu' }), 'Delete');
    await page.getByRole('dialog', { name: 'Delete this post?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible();
    await expect(card).toHaveCount(0);
});

test('two members talk under a post: reaction, comment, reply, live @phone', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const { id } = await writePost(maya, `Sign design ${unique()}`);
    const [mayas, noahs] = await Promise.all([open(maya, `/post/${id}`), open(noah, `/post/${id}`)]);
    await Promise.all([skipCelebrations(mayas), skipCelebrations(noahs)]);
    await expect(mayas.getByText('No comments yet.', { exact: false })).toBeVisible();

    await noahs.getByRole('button', { name: 'React', exact: true }).click();
    await expect(noahs.getByRole('button', { name: '1 reaction' })).toBeVisible();
    // All six, by keyboard
    await noahs.getByRole('button', { name: 'Choose a reaction' }).press('Enter');
    await noahs.getByRole('group', { name: 'Reactions' }).getByRole('button', { name: 'Fire' }).press('Enter');
    await expect(noahs.getByRole('button', { name: 'Fire: your reaction. Press to take it back.' })).toBeVisible();

    await noahs.getByLabel('Write a comment').fill('The plain one reads best from across the street.');
    await noahs.getByRole('button', { name: 'Post', exact: true }).click();
    // Maya did nothing: it arrives.
    const said = mayas.getByRole('region', { name: 'Comments' });
    await expect(said.getByText('The plain one reads best')).toBeVisible();

    await said.getByRole('button', { name: `Reply to ${noah.name}` }).click();
    await said.getByLabel(`Reply to ${noah.name}`, { exact: true }).and(mayas.getByRole('textbox')).fill('Then I will take the plain one.');
    await said.getByRole('button', { name: 'Reply', exact: true }).last().click();
    await expect(noahs.getByText('Then I will take the plain one.')).toBeVisible();

    await choose(noahs, noahs.getByRole('button', { name: 'Your comment: menu' }), 'Edit');
    await noahs.getByLabel('Your comment', { exact: true }).fill('The plain one reads best at night.');
    await noahs.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(said.getByText('The plain one reads best at night.')).toBeVisible();

    await choose(noahs, noahs.getByRole('button', { name: 'Your comment: menu' }), 'Delete');
    await noahs.getByRole('dialog', { name: 'Delete this comment?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(said.getByText('The plain one reads best at night.')).toHaveCount(0);
});

test('the league filter shows one league, and only members can post there', async ({ member, open }) => {
    const [maya, sara] = await Promise.all([member({ name: 'Maya', leagues: ['sflbl'] }), member({ name: 'Sara', leagues: ['esmg'] })]);
    const miami = `Miami news ${unique()}`, crm = `CRM news ${unique()}`;
    await writePost(maya, miami);
    await writePost(sara, crm, { league: 'esmg' });
    const page = await open(maya);
    await seePost(page, crm);
    await seePost(page, miami);
    await page.evaluate(() => window.scrollTo(0, 0));
    const filter = page.getByRole('group', { name: 'Filter by league' });
    await filter.getByRole('button', { name: 'ESMG' }).click();
    await seePost(page, crm);
    await expect(post(page, miami)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Join this league to post' })).toBeVisible();
    await filter.getByRole('button', { name: 'SFLBL' }).click();
    await seePost(page, miami);
    await expect(post(page, crm)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Write something...' })).toBeVisible();
});

test('a new post by someone else waits behind a button', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const page = await open(maya);
    await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible();
    const title = `Fresh ${unique()}`;
    await writePost(noah, title);
    await expect(async () => {
        // The first one may be a post of another test.
        if (!await post(page, title).isVisible()) await page.getByRole('button', { name: /\d+ new posts?/ }).click({ timeout: 5000 });
        await expect(post(page, title)).toBeVisible({ timeout: 3000 });
    }).toPass();
});

test('a link to one comment opens it, also far down', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const { id } = await writePost(maya, `Long talk ${unique()}`);
    for (let n = 0; n < 6; n++) await writeComment(maya, id, `Line ${n} of a long conversation here.`);
    const last = await writeComment(noah, id, 'This is the one the alert was about.');
    const page = await open(maya, `/post/${id}?comment=${last.id}`);
    await expect(page.getByText('This is the one the alert was about.')).toBeInViewport();
    await page.goto(`/post/${id}?comment=${id}`);
    await expect(page.getByText('The comment from your link is not here any more.')).toBeVisible();
});

test('a league page has its own feed, and a deleted post leaves it at once', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const title = `Only here ${unique()}`;
    const { id } = await writePost(maya, title);
    const page = await open(noah, '/leagues/sflbl');
    await expect(page.getByRole('heading', { name: 'SFLBL', level: 1 })).toBeVisible();
    await expect(post(page, title)).toBeVisible();
    await expect(async () => {
        // The page listens a moment after it shows the posts.
        await sql(`UPDATE posts SET title = ${q(`${title}, changed`)} WHERE id = ${q(id)}`);
        await expect(post(page, `${title}, changed`)).toBeVisible({ timeout: 2000 });
    }).toPass();
    await done(maya.api.from('posts').delete().eq('id', id).select('id'));
    await expect(post(page, title)).toHaveCount(0);
    await page.goto('/leagues/sales-basics');
    await expect(page).toHaveURL(/\/classrooms\/sales-basics$/);
});
