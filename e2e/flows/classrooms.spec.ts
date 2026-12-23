import { LESSON_VIDEO } from '../support/files';
import { expect, q, skipCelebrations, sql, test, unique } from '../support/test';

test('a classroom from nothing to a finished lesson with a video @phone', async ({ member, open }) => {
    test.slow();
    const [dylan, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Maya' })]);
    const name = `First sale ${unique()}`;

    const admin = await open(dylan, '/classrooms');
    await admin.getByRole('button', { name: 'Create classroom' }).click();
    const create = admin.getByRole('dialog', { name: 'Create New Classroom' });
    await create.getByLabel('Classroom Name *').fill(name);
    await create.getByLabel('Description').fill('One lesson, one video.');
    await create.getByRole('button', { name: 'Create Classroom' }).click();
    await expect(admin.getByRole('heading', { name, level: 1 })).toBeVisible();
    const address = new URL(admin.url()).pathname;

    await admin.getByRole('button', { name: 'Create Your First Module' }).click();
    const module = admin.getByRole('dialog', { name: 'Create Module' });
    await module.getByRole('textbox').first().fill('Listening');
    await module.getByRole('button', { name: /^(Create|Save|Add)/ }).last().click();
    await expect(module).toBeHidden();
    await admin.getByRole('button', { name: /Listening/ }).click();
    await admin.getByRole('button', { name: 'Add lesson' }).click();
    const lesson = admin.getByRole('dialog', { name: 'Add lesson' });
    await lesson.getByLabel('Title').fill('Three questions');
    await lesson.getByLabel('Video file').setInputFiles(LESSON_VIDEO);
    await lesson.getByRole('textbox', { name: /Write the lesson/ }).fill('Ask three questions before you talk about price.');
    await lesson.getByRole('button', { name: 'Add lesson' }).click();
    await expect(lesson).toBeHidden({ timeout: 60_000 });
    await expect(admin.getByRole('button', { name: 'Edit Three questions' })).toBeVisible();

    const page = await open(maya, '/classrooms');
    await skipCelebrations(page);
    await page.getByLabel('Search classrooms').fill(name);
    await page.getByRole('link', { name: new RegExp(name) }).click();
    await page.getByRole('button', { name: /Listening/ }).click();
    await page.getByRole('listitem').getByRole('button', { name: /Three questions/ }).click();
    await expect(page.getByText('Ask three questions before you talk about price.')).toBeVisible();
    // The private video really plays: its length is known only after the browser read it.
    const video = page.locator('video');
    await expect.poll(() => video.evaluate(player => (player as HTMLVideoElement).duration || 0)).toBeGreaterThan(1);

    await page.getByRole('button', { name: 'Mark Complete' }).click();
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
    await expect(page.locator('[data-reward=milestone]')).toContainText('Module complete');
    await page.getByLabel('Write a comment').fill('My three questions: budget, date, who decides.');
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByRole('paragraph').filter({ hasText: 'My three questions: budget, date, who decides.' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
    await page.goto('/classrooms');
    await expect(page.getByRole('link', { name: new RegExp(name) }).getByText('1 of 1 lessons')).toBeVisible();

    // The lesson's address without its module, as an alert has it
    const id = await sql(`SELECT r.id FROM recordings r JOIN groups g ON g.id = r.group_id WHERE g.name = ${q(name)}`);
    await admin.goto(`${address}?lesson=${id}`);
    await expect(admin.getByText('My three questions: budget, date, who decides.')).toBeVisible();
});

test('a private classroom is closed until an admin adds the member', async ({ member, open }) => {
    const [dylan, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Maya' })]);
    const word = unique(), name = `Inner circle ${word}`, slug = `inner-${word}`;
    await sql(`WITH room AS (INSERT INTO groups (slug, name, kind, layout_mode, is_private, created_by) VALUES (${q(slug)}, ${q(name)}, 'classroom', 'learn', true, ${q(dylan.id)}) RETURNING id),
        part AS (INSERT INTO modules (group_id, title, display_order, created_by) SELECT id, 'Secret module', 0, ${q(dylan.id)} FROM room RETURNING id, group_id)
        INSERT INTO recordings (group_id, module_id, title, content, display_order, published_by) SELECT group_id, id, 'Secret lesson', '<p>For members only.</p>', 0, ${q(dylan.id)} FROM part`);

    const page = await open(maya, '/classrooms');
    await expect(page.getByRole('link', { name: /Sales basics/ })).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
    await page.goto(`/classrooms/${slug}`);
    await expect(page.getByText(/not found|not available|private classroom|does not exist/i).first()).toBeVisible();
    await expect(page.getByText('Secret module')).toHaveCount(0);
    expect((await maya.api.from('recordings').select('id').eq('title', 'Secret lesson')).data).toEqual([]);

    const admin = await open(dylan, `/classrooms/${slug}?tab=members`);
    await admin.getByLabel('Add a member').fill(maya.name);
    await admin.getByRole('listitem').filter({ hasText: maya.name }).getByRole('button', { name: 'Add' }).click();
    await expect(admin.getByText(`${maya.name} is in this classroom.`)).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: /Secret module/ }).click();
    await page.getByRole('listitem').getByRole('button', { name: /Secret lesson/ }).click();
    await expect(page.getByText('For members only.')).toBeVisible();
});
