import { expect, newTrade, test } from '../support/test';

test('find a member by trade and area, save them and write a private note @phone', async ({ member, open }) => {
    const { trade, area } = await newTrade();
    const [arif, maya] = await Promise.all([
        member({ name: 'Arif', listing: { trade, area, headline: 'Short films for cafés', phone: '(305) 555-0134' } }),
        member({ name: 'Maya' }),
    ]);
    const page = await open(maya, '/directory');
    await page.getByLabel('Search the directory').fill(`${trade} ${area}`);
    await expect(page.getByText('1 member', { exact: true })).toBeVisible();
    await page.getByLabel('Search the directory').fill('');
    await page.getByLabel('Trade').selectOption(trade);
    await page.getByLabel('Area').selectOption(area);
    await expect(page.getByText('1 member', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ask with a request' })).toBeVisible();
    // Back from a profile returns to the same results.
    await page.getByRole('link', { name: arif.name, exact: true }).click();
    await expect(page.getByRole('heading', { name: arif.name, level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:(305)5550134'.replace(/[()]/g, ''));
    await page.goBack();
    await expect(page.getByLabel('Trade')).toHaveValue(/.+/);

    await page.getByRole('button', { name: `Save ${arif.name}` }).click();
    await expect(page.getByRole('button', { name: `${arif.name} is saved. Remove` })).toBeVisible();
    await page.getByRole('link', { name: 'Saved contacts' }).first().click();
    const note = page.getByLabel(`Private note about ${arif.name}. Only you can see it.`);
    await note.fill('Met at the market. Ask about June.');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText('Note saved.')).toBeVisible();
    await page.reload();
    await expect(note).toHaveValue('Met at the market. Ask about June.');
    await page.getByLabel('Search your saved contacts').fill('june');
    await expect(note).toBeVisible();

    // Arif sees nothing of it.
    const arifs = await open(arif, `/profile/${maya.username}`);
    await expect(arifs.getByRole('heading', { name: maya.name, level: 1 })).toBeVisible();
    await expect(arifs.getByText('Ask about June')).toHaveCount(0);

    await page.getByRole('button', { name: `${arif.name} is saved. Remove` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText(arif.name)).toHaveCount(0);
});

test('a member changes their listing and contact methods, and others see it', async ({ member, open }) => {
    const { trade, area } = await newTrade();
    const [noah, maya] = await Promise.all([member({ name: 'Noah' }), member({ name: 'Maya' })]);
    const page = await open(noah, '/profile');
    await page.getByRole('button', { name: 'Fill in' }).click();
    const form = page.getByRole('dialog', { name: 'Your listing' });
    await form.getByRole('button', { name: 'Both', exact: true }).click();
    await form.getByLabel('Trade').selectOption(trade);
    await form.getByLabel('Main area').selectOption(area);
    await form.getByLabel(/What do you offer/).fill('See www.noah-builds.com');
    await form.getByRole('button', { name: 'Save listing' }).click();
    await expect(form.getByRole('alert')).toBeVisible();
    await form.getByLabel(/What do you offer/).fill('Small shops, built on time');
    await form.getByRole('button', { name: 'Save listing' }).click();
    await expect(form).toBeHidden();

    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const contact = page.getByRole('dialog', { name: 'Contact methods' });
    await contact.getByLabel('Phone').fill('(817) 555-0162');
    await contact.getByLabel(/^WhatsApp/).fill('817 555 0162');
    await contact.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(contact.getByRole('alert')).toContainText('country code');
    await contact.getByLabel(/^WhatsApp/).fill('+1 817 555 0162');
    await contact.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(contact).toBeHidden();

    const mayas = await open(maya, `/profile/${noah.username}`);
    await expect(mayas.getByText('Small shops, built on time')).toBeVisible();
    await expect(mayas.getByText(trade, { exact: true })).toBeVisible();
    await expect(mayas.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/18175550162');
});

test('the full profile is locked for a new member and open later @phone', async ({ member, open }) => {
    const { trade, area } = await newTrade();
    const [ella, imani, maya] = await Promise.all([
        member({ name: 'Ella', listing: { trade, area } }), member({ name: 'Imani', daysAgo: 1, fullProfile: true, listing: { trade, area } }), member({ name: 'Maya' }),
    ]);
    const page = await open(maya, `/profile/${ella.username}`);
    await expect(page.getByText(`${ella.name}’s full profile unlocks at 7 days and 75 points.`)).toBeVisible();
    await expect(page.getByRole('link', { name: `Message ${ella.name}` })).toBeVisible();

    const own = await open(ella, '/profile');
    await expect(own.getByText(/Unlocks at 7 days and 75 points/)).toBeVisible();
    await expect(own.getByRole('button', { name: 'Edit profile' })).toHaveCount(0);

    const imanis = await open(imani, '/profile');
    await imanis.getByRole('button', { name: 'Edit profile' }).click();
    const form = imanis.getByRole('dialog', { name: 'Your full profile' });
    await form.getByRole('textbox').first().fill('I restore floors, plaster and windows.');
    await form.getByRole('button', { name: 'Save profile' }).click();
    await expect(form).toBeHidden();
    await page.goto(`/profile/${imani.username}`);
    await expect(page.getByText('I restore floors, plaster and windows.')).toBeVisible();
});

test('an admin gives a trade badge, and it stands on the listing', async ({ member, open }) => {
    const { trade, area } = await newTrade();
    const [arif, maya, dylan] = await Promise.all([member({ name: 'Arif', listing: { trade, area } }), member({ name: 'Maya' }), member({ name: 'Dylan', role: 'admin' })]);
    const admin = await open(dylan, '/admin/badges');
    await admin.getByLabel('League').selectOption('SFLBL');
    await admin.getByRole('button', { name: `Choose the ${trade} holder` }).click();
    await admin.getByLabel('Search members').fill(arif.name);
    await admin.getByRole('button', { name: `Choose ${arif.name}` }).click();
    await expect(admin.getByRole('button', { name: `Change the ${trade} holder` })).toBeVisible();

    const page = await open(maya, `/profile/${arif.username}`);
    await expect(page.getByText(`${trade} badge holder, SFLBL`)).toBeVisible();

    await admin.getByRole('button', { name: `Remove the ${trade} badge` }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(admin.getByRole('button', { name: `Choose the ${trade} holder` })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: arif.name, level: 1 })).toBeVisible();
    await expect(page.getByText(`${trade} badge holder, SFLBL`)).toHaveCount(0);
});
