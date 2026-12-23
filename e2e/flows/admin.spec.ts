import { readFile } from 'node:fs/promises';
import { expect, job, points, q, rows, sql, test, unique } from '../support/test';

// Other tests add applications and requests at the same time, so these look for
// their own things and never for a total that has to be exact.

test('Today counts what waits and leads to it @phone', async ({ member, open }) => {
    const [dylan, jules] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Jules', status: 'applicant' })]);
    const page = await open(dylan, '/admin');
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    const line = page.getByRole('link', { name: /\d+ applications? to approve or decline/ });
    const count = async () => Number(/\d+/.exec(await line.innerText())![0]);
    await expect(line).toBeVisible();
    expect(await count()).toBeGreaterThanOrEqual(1);
    for (const number of ['Approved members', 'Requests answered in 48 hours', 'Buyers who talked to someone', 'Back in their second week', 'Admin time']) {
        await expect(page.getByRole('main').getByText(number, { exact: false }).first()).toBeVisible();
    }
    await line.click();
    await expect(page.getByRole('heading', { name: jules.name })).toBeVisible();
});

test('the five weekly numbers and where members come from', async ({ member, open }) => {
    const page = await open(await member({ name: 'Dylan', role: 'admin' }), '/admin/metrics');
    for (const number of ['Approved members', 'Requests answered in 48 hours', 'Buyers who talked to someone', 'Back in their second week', 'Admin time', 'Where members come from']) {
        await expect(page.getByRole('heading', { name: number, exact: true })).toBeVisible();
    }
    await page.getByText('Show as a table').first().click();
    await expect(page.getByRole('row', { name: /so far/ }).first()).toBeVisible();
    await page.getByRole('tab', { name: 'Last 8 weeks' }).click();
    await expect(page.getByRole('columnheader', { name: 'QR code' })).toBeVisible();
});

test('points are changed with a reason, and the member reads it', async ({ member, open }) => {
    const [dylan, ella] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Ella' })]);
    const ellas = await open(ella, '/me');
    await expect(points(ellas)).toHaveAccessibleName(/^0 points/);
    const admin = await open(dylan, '/admin/points?tab=members');
    await admin.getByLabel('Find a member').fill(ella.username);
    await admin.getByRole('link', { name: new RegExp(ella.name) }).click();
    await admin.getByLabel('Points to add or take away').fill('15');
    const save = admin.getByRole('button', { name: 'Save change' });
    await expect(save).toBeDisabled();
    await admin.getByLabel('Reason for the change').fill('Helped at the Dallas meetup');
    await save.click();
    await expect(admin.getByText(`+15 saved for ${ella.name}.`)).toBeVisible();
    await expect(points(ellas)).toHaveAccessibleName(/^15 points/);
    await expect(ellas.getByText('Helped at the Dallas meetup')).toBeVisible();
    // Kept with the admin's name
    await expect(admin.getByRole('heading', { name: 'Changes by admins' })).toBeVisible();
    await expect(admin.getByText(dylan.name).last()).toBeVisible();
});

test('a question about points gets an answer', async ({ member, open }) => {
    const [dylan, ben] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Ben' })]);
    const page = await open(ben, '/me');
    await page.getByRole('button', { name: /Points look wrong/ }).click();
    const form = page.getByRole('dialog');
    await form.getByRole('textbox').fill('My Saturday comment is missing.');
    await form.getByRole('button', { name: /^Send/ }).click();
    await expect.poll(() => sql(`SELECT count(*) FROM point_reports WHERE user_id = ${q(ben.id)}`)).toBe('1');
    const admin = await open(dylan, '/admin/points');
    await admin.getByLabel(`Answer to ${ben.name}`).fill('It was under your own post.');
    await admin.locator('form').filter({ has: admin.getByLabel(`Answer to ${ben.name}`) }).getByRole('button', { name: 'Send answer' }).click();
    await expect(admin.getByText(`Answer sent to ${ben.name}.`)).toBeVisible();
    await page.goto('/alerts');
    await expect(page.getByText('It was under your own post.')).toBeVisible();
});

test('the first weeks: a quiet member is on the list, and an admin decides', async ({ member, open }) => {
    const [dylan, leo] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Leo', daysAgo: 8 })]);
    await job('run_week_one_checks()');
    const page = await open(dylan, '/admin/week-one');
    const note = page.getByLabel(`Note about ${leo.name}`);
    await note.fill('Travelling until Friday, I spoke to him.');
    await page.locator('.card').filter({ has: note }).getByRole('button', { name: 'Keep', exact: true }).click();
    await expect(page.getByText(`${leo.name} stays. Your note is saved.`)).toBeVisible();
    expect(await rows(`SELECT note FROM week_one_actions WHERE user_id = ${q(leo.id)}`)).toEqual([{ note: 'Travelling until Friday, I spoke to him.' }]);
});

test('a QR code: made, downloaded, and counted', async ({ member, open }) => {
    const [dylan, amina] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Amina', status: 'applicant' })]);
    const label = `Shirt ${unique()}`;
    const page = await open(dylan, '/admin/qr');
    await page.getByLabel('Where the code will be').fill(label);
    await page.getByRole('button', { name: 'Create QR code' }).click();
    const card = page.locator('.card').filter({ has: page.getByRole('heading', { name: label }) });
    await expect(card.getByText('0 applications, 0 approved')).toBeVisible();
    const download = page.waitForEvent('download');
    await card.getByRole('link', { name: `Download the code for ${label} as PNG` }).click();
    const file = await readFile((await (await download).path())!);
    expect(file.subarray(1, 4).toString()).toBe('PNG');
    const address = await card.getByRole('link', { name: /\/join\?src=/ }).getAttribute('href');
    const code = new URL(address!).searchParams.get('src');
    await sql(`UPDATE applications SET source_code = ${q(code)} WHERE user_id = ${q(amina.id)}`);
    await page.getByRole('button', { name: 'Refresh counts' }).click();
    await expect(card.getByText('1 application, 0 approved')).toBeVisible();
});

test('an announcement for one league: on its page, in the alerts, closed for good', async ({ member, open }) => {
    // MIBL is this test's league. An announcement to everyone would reach the other tests.
    const [dylan, imani, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Imani', leagues: ['mibl'] }), member({ name: 'Maya' })]);
    const title = `Meetup moved ${unique()}`;
    const admin = await open(dylan, '/admin/announcements');
    await admin.getByRole('button', { name: 'New announcement' }).click();
    await admin.getByLabel('Title').fill(title);
    await admin.getByLabel('Text').fill('We meet at seven, not at six.');
    await admin.getByRole('button', { name: 'One league' }).click();
    await admin.getByLabel('League').selectOption('MIBL');
    await admin.getByRole('button', { name: 'Publish' }).click();
    await expect(admin.getByRole('heading', { name: title })).toBeVisible();

    const page = await open(imani, '/alerts');
    await page.getByRole('link', { name: new RegExp(`Announcement: .*${title}`) }).click();
    const banner = page.getByRole('region', { name: 'Announcement' }).filter({ hasText: title });
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Close this announcement' }).click();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'MIBL', level: 1 })).toBeVisible();
    await expect(banner).toHaveCount(0);

    const mayas = await open(maya, '/alerts');
    await expect(mayas.getByText(/up to date|unread/).first()).toBeVisible();
    await expect(mayas.getByText(title)).toHaveCount(0);
});

test('the admin pages are closed for members', async ({ member, open }) => {
    const page = await open(await member({ name: 'Maya' }), '/admin');
    await expect(page.getByRole('heading', { name: 'Welcome back, Maya' })).toBeVisible();
    for (const path of ['/admin/users', '/admin/points', '/admin/library']) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/$/);
    }
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveCount(0);
});
