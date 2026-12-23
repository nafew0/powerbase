import { choose, expect, points, post, q, rows, skipCelebrations, sql, test, unique, writeComment, writePost } from '../support/test';

test('a post earns points and a streak, celebrates, and gives the points back when it is deleted @phone', async ({ member, open }) => {
    const maya = await member({ name: 'Maya' });
    const page = await open(maya);
    await expect(points(page)).toHaveAccessibleName(/^0 points, 0 day streak/);
    const title = `First words ${unique()}`;
    await page.getByRole('button', { name: 'Write something...' }).click();
    const form = page.getByRole('dialog', { name: 'New post' });
    await form.getByLabel('Title').fill(title);
    await form.getByRole('textbox', { name: /What would you like to share/ }).fill('I run a small café and look for a film.');
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.locator('[data-reward=points]').getByText('+5')).toBeVisible();
    await expect(page.locator('[data-reward=streak]')).toContainText('streak');
    await expect(page.locator('[data-reward=milestone]')).toContainText('First post');
    await expect(points(page)).toHaveAccessibleName(/^5 points, 1 day streak/);

    await choose(page, post(page, title).getByRole('button', { name: 'Post menu' }), 'Delete');
    await page.getByRole('dialog', { name: 'Delete this post?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(points(page)).toHaveAccessibleName(/^0 points, 0 day streak/);
});

test('a comment earns 3 points, and 5 more the first time', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const { id } = await writePost(maya, `Questions ${unique()}`);
    const page = await open(noah, `/post/${id}`);
    await page.getByLabel('Write a comment').fill('How long did the permit take you?');
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(points(page)).toHaveAccessibleName(/^8 points/);
    await page.getByLabel('Write a comment').fill('And who did you ask at the city office?');
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(points(page)).toHaveAccessibleName(/^11 points/);
    // Too short to count
    await page.getByLabel('Write a comment').fill('Thanks!');
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Thanks!' })).toBeVisible();
    await page.goto('/me');
    await expect(page.getByRole('heading', { name: 'Your points' })).toBeVisible();
    await expect(points(page)).toHaveAccessibleName(/^11 points/);
});

test('a reward that came while the member was away plays once', async ({ member, open }) => {
    const [maya, noah] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah' })]);
    const { id } = await writePost(maya, `While away ${unique()}`);
    await writeComment(noah, id, 'A first comment, written on a phone.');
    const page = await open(noah);
    await expect(page.locator('[data-reward=milestone]')).toBeVisible();
    await expect.poll(async () => (await rows(`SELECT 1 FROM reward_inbox WHERE user_id = ${q(noah.id)}`)).length).toBe(0);
    await page.reload();
    await expect(points(page)).toHaveAccessibleName(/^8 points/);
    await expect(page.locator('[data-reward]')).toHaveCount(0);
});

test('the Monday ceremony plays once and can be skipped @phone', async ({ member, open }) => {
    const maya = await member({ name: 'Maya', daysAgo: 20 });
    const page = await open(maya, '/leaderboard', { motion: true });
    const ceremony = page.locator('[data-reward=ceremony]');
    await expect(ceremony).toBeVisible();
    await expect(ceremony.getByText('Last week’s results')).toBeVisible();
    await expect(ceremony.getByRole('listitem', { name: /^Number 1: / })).toBeVisible();
    await ceremony.getByRole('button', { name: 'Skip' }).click();
    await ceremony.getByRole('button', { name: 'Continue' }).click();
    await expect(ceremony).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Leaderboard', level: 1 })).toBeVisible();
    await expect(points(page)).toHaveAccessibleName(/points/);
    await expect(ceremony).toHaveCount(0);
});

test('the leaderboard follows points live, for the week and for all time @phone', async ({ member, open }) => {
    const maya = await member({ name: 'Maya' });
    const page = await open(maya, '/leaderboard');
    await skipCelebrations(page); // 900 points earn a badge too
    await expect(page.getByRole('heading', { name: 'Leaderboard', level: 1 })).toBeVisible();
    await sql(`INSERT INTO point_activities (user_id, action_type, points, description) VALUES (${q(maya.id)}, 'manual_adjustment', 900, 'For the test')`);
    // The row of a member says "You" in the list and their name on the podium.
    const own = page.getByRole('main').getByRole('link', { name: new RegExp(`(\\bYou\\b|${maya.name}).*900`) });
    await expect(own.first()).toBeVisible();
    await page.getByRole('tab', { name: 'All time' }).click();
    await expect(own.first()).toBeVisible();
    await page.goto('/leagues/sflbl/leaderboard');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SFLBL');
});

test('sounds and motion can be turned off, and stay off', async ({ member, open }) => {
    const page = await open(await member({ name: 'Maya' }), '/me', { motion: true });
    await skipCelebrations(page);
    const sound = page.getByRole('switch', { name: 'Reward sounds' }), calm = page.getByRole('switch', { name: 'Less motion' });
    const before = await sound.getAttribute('aria-checked');
    const after = before === 'true' ? 'false' : 'true';
    await sound.click();
    await expect(sound).toHaveAttribute('aria-checked', after);
    await expect(calm).toHaveAttribute('aria-checked', 'false');
    await calm.click();
    await page.reload();
    await expect(sound).toHaveAttribute('aria-checked', after);
    await expect(calm).toHaveAttribute('aria-checked', 'true');
});
