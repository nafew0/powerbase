import { expect, test, unique } from '../support/test';

test('an admin writes a guide, publishes it, and members read it @phone', async ({ member, open }) => {
    const [dylan, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Maya' })]);
    const title = `Good first call ${unique()}`;
    const admin = await open(dylan, '/admin/library');
    await admin.getByRole('button', { name: 'New guide' }).click();
    await admin.getByRole('dialog', { name: 'New guide' }).getByLabel('Title').fill(title);
    await admin.getByRole('button', { name: 'Start writing' }).click();
    await expect(admin.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    await admin.getByRole('textbox', { name: 'Text of the guide' }).fill('Listen for five minutes before you say what you sell.');
    await admin.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(admin.getByText('Saved. The guide is still hidden.')).toBeVisible();

    const page = await open(maya, '/library');
    await expect(page.getByRole('link', { name: /Community rules/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(title) })).toHaveCount(0);

    await admin.getByRole('button', { name: 'Publish', exact: true }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(admin.getByText('Published. Members can read it now.')).toBeVisible();
    await page.reload();
    await page.getByRole('link', { name: new RegExp(title) }).click();
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    await expect(page.getByText('Listen for five minutes before you say what you sell.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
});

test('two admins save the same guide: the second one is asked, and nothing is lost', async ({ member, open }) => {
    const [dylan, lexi] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Lexi', role: 'admin' })]);
    const title = `Shared guide ${unique()}`;
    const dylans = await open(dylan, '/admin/library');
    await dylans.getByRole('button', { name: 'New guide' }).click();
    await dylans.getByRole('dialog', { name: 'New guide' }).getByLabel('Title').fill(title);
    await dylans.getByRole('button', { name: 'Start writing' }).click();
    await expect(dylans.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    const lexis = await open(lexi, new URL(dylans.url()).pathname);
    const text = (page: typeof dylans) => page.getByRole('textbox', { name: 'Text of the guide' });
    await expect(text(lexis)).toBeVisible();

    await text(dylans).fill('The words of Dylan.');
    await dylans.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dylans.getByText('Everything is saved')).toBeVisible();

    await text(lexis).fill('The words of Lexi.');
    await lexis.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(lexis.getByText('Someone else saved this guide after you opened it.')).toBeVisible();
    await expect(text(lexis)).toHaveText('The words of Lexi.');
    await lexis.getByRole('button', { name: 'Save mine on top' }).click();
    await expect(lexis.getByText('Everything is saved')).toBeVisible();

    await dylans.reload();
    await expect(text(dylans)).toHaveText('The words of Lexi.');
    await dylans.getByRole('button', { name: 'Earlier versions' }).click();
    await dylans.getByRole('dialog', { name: 'Earlier versions' }).getByRole('button', { name: new RegExp(`${dylan.name},`) }).first().click();
    await expect(dylans.getByRole('dialog').getByText('The words of Dylan.')).toBeVisible();
});

test('how PowerBase works says the real numbers @phone', async ({ member, open }) => {
    const page = await open(await member({ name: 'Maya' }), '/guide');
    await expect(page).toHaveURL(/\/how-it-works$/);
    await expect(page.getByRole('row', { name: /Write a post/ })).toContainText('+5');
    await expect(page.getByRole('row', { name: /Comment on someone’s post/ })).toContainText('+3');
    await page.getByRole('link', { name: 'history' }).click();
    await expect(page.getByRole('heading', { name: 'Your points' })).toBeVisible();
});
