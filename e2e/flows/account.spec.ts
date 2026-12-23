import { codeFor, done, expect, q, sql, test, unique, writePost } from '../support/test';

const accounts = (id: string) => sql(`SELECT count(*) FROM auth.users WHERE id = ${q(id)}`);

test('delete the account in Settings: the member is gone, the text stays without a name @phone', async ({ member, open }) => {
    const [arif, maya] = await Promise.all([member({ name: 'Arif' }), member({ name: 'Maya' })]);
    const title = `Goodbye ${unique()}`;
    const { id } = await writePost(arif, title);
    await done(arif.api.from('messages').insert({ sender_id: arif.id, recipient_id: maya.id, content: 'See you around.' }).select('id').single());

    const page = await open(arif, '/settings?tab=account');
    await page.getByRole('button', { name: 'Delete account' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
    const last = dialog.getByRole('button', { name: 'Delete for good' });
    await expect(last).toBeDisabled();
    await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
    await last.click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await accounts(arif.id)).toBe('0');

    const mayas = await open(maya, `/post/${id}`);
    await expect(mayas.getByRole('heading', { name: title })).toBeVisible();
    await expect(mayas.getByRole('article').getByText('Former member').first()).toBeVisible();
    await expect(mayas.getByText(arif.name)).toHaveCount(0);
    await mayas.goto(`/profile/${arif.username}`);
    await expect(mayas.getByRole('heading', { name: 'This profile is not available', exact: true })).toBeVisible();
    await mayas.goto('/messages');
    await expect(mayas.getByText('No chats yet.', { exact: false })).toBeVisible();
});

test('delete the account without the app, with a code from an email @phone', async ({ member, open }) => {
    const omar = await member({ name: 'Omar' });
    const page = await open(null, '/delete-account');
    await expect(page.getByRole('heading', { name: 'Delete your account' })).toBeVisible();
    await page.getByLabel('Email address').fill(omar.email);
    await page.getByRole('button', { name: 'Send code' }).click();
    await page.getByLabel('Six-digit code').fill(await codeFor(omar.email));
    await page.getByRole('button', { name: 'Continue' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
    await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
    await dialog.getByRole('button', { name: 'Delete for good' }).click();
    await expect(page.getByText('Your account is deleted.', { exact: false })).toBeVisible();
    expect(await accounts(omar.id)).toBe('0');
});

test('an unknown address gets the same answer as a member', async ({ open }) => {
    const page = await open(null, '/delete-account');
    await page.getByLabel('Email address').fill(`nobody.${unique()}@example.test`);
    await page.getByRole('button', { name: 'Send code' }).click();
    await expect(page.getByText(/If .* has an account, a code is on its way/)).toBeVisible();
});

test('a new name in Settings shows on the profile', async ({ member, open }) => {
    const page = await open(await member({ name: 'Maya' }), '/settings');
    await page.getByLabel('Your name').fill('Maya of the Bakery');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Maya of the Bakery', level: 1 })).toBeVisible();
});
