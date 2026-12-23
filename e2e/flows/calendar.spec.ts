import { expect, job, q, rows, sql, test, unique, type Member } from '../support/test';

/** A classroom of their own: a new event tells every member of its group. */
async function room(owner: Member, ...members: Member[]) {
    const [{ id }] = await rows<{ id: string }>('SELECT gen_random_uuid() AS id');
    const name = `Class ${unique()}`;
    await sql(`INSERT INTO groups (id, slug, name, kind, layout_mode, is_private, created_by) VALUES (${q(id)}, ${q(`class-${unique()}`)}, ${q(name)}, 'classroom', 'learn', true, ${q(owner.id)});
        ${members.map(one => `INSERT INTO group_members (group_id, user_id) VALUES (${q(id)}, ${q(one.id)}) ON CONFLICT DO NOTHING;`).join('\n')}`);
    return { id, name };
}
/** Tomorrow on New York's clock, as the date field wants it. */
const tomorrow = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(Date.now() + 24 * 3_600_000);

test('an event in two time zones: add it, answer, be reminded @phone', async ({ member, open }) => {
    test.slow();
    const [dylan, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Maya' })]);
    const group = await room(dylan, maya);
    const title = `Live class ${unique()}`;

    const admin = await open(dylan, `/calendar?group=${group.id}`);
    await admin.getByRole('button', { name: 'New event' }).click();
    const form = admin.getByRole('dialog', { name: 'New event' });
    await form.getByLabel('Title').fill(title);
    await expect(form.getByLabel('Who is it for?')).toHaveValue(group.id);
    await form.getByLabel('Starts').fill(`${tomorrow()}T18:00`);
    await expect(form.getByLabel('Ends')).toHaveValue(`${tomorrow()}T19:00`);
    await form.getByLabel(/^Meeting link/).fill('https://meet.example.com/class');
    await form.getByRole('button', { name: 'Create event' }).click();
    await expect(form).toBeHidden();
    const coming = admin.getByRole('region', { name: 'Coming up' });
    await expect(coming.getByRole('button', { name: new RegExp(title) })).toContainText(/6:00 PM – 7:00 PM E[SD]T/);

    const page = await open(maya, `/calendar?group=${group.id}`, { timezone: 'America/Los_Angeles' });
    await expect(page.getByRole('button', { name: 'New event' })).toHaveCount(0);
    await page.getByRole('region', { name: 'Coming up' }).getByRole('button', { name: new RegExp(title) }).click();
    const details = page.getByRole('dialog', { name: title });
    await expect(details.getByText(/3:00 PM – 4:00 PM P[SD]T/)).toBeVisible();
    await expect(details.getByRole('link', { name: 'Join online' })).toHaveAttribute('href', 'https://meet.example.com/class');
    await expect(details.getByRole('button', { name: 'Edit event' })).toHaveCount(0);
    await details.getByRole('button', { name: /^Going/ }).click();
    await expect(details.getByRole('button', { name: /^Going/ })).toHaveAttribute('aria-pressed', 'true');
    await details.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('region', { name: 'Coming up' }).getByText('1 going · You are going')).toBeVisible();

    const [event] = await rows<{ id: string }>(`SELECT id FROM events WHERE title = ${q(title)}`);
    // The job looks one hour ahead. Twice, because it runs every five minutes.
    const soon = `(SELECT start_time - interval '30 minutes' FROM events WHERE id = ${q(event.id)})`;
    await job(`remind_events(${soon})`);
    await job(`remind_events(${soon} + interval '5 minutes')`);
    await page.goto('/alerts');
    const reminder = page.getByRole('link', { name: new RegExp(`Event reminder: Starting soon: ${title}`) });
    await expect(reminder).toHaveCount(1);
    await reminder.click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
});

test('changing and deleting an event', async ({ member, open }) => {
    const [dylan, maya] = await Promise.all([member({ name: 'Dylan', role: 'admin' }), member({ name: 'Maya' })]);
    const group = await room(dylan, maya);
    const title = `Coffee ${unique()}`;
    await sql(`INSERT INTO events (title, start_time, end_time, is_virtual, location, group_id, created_by) VALUES (${q(title)}, now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Wynwood', ${q(group.id)}, ${q(dylan.id)})`);
    const admin = await open(dylan, `/calendar?group=${group.id}`);
    const row = admin.getByRole('region', { name: 'Coming up' }).getByRole('button', { name: new RegExp(title) });
    await row.click();
    await admin.getByRole('dialog', { name: title }).getByRole('button', { name: 'Edit event' }).click();
    const form = admin.getByRole('dialog', { name: 'Edit event' });
    await form.getByLabel('Place').fill('Brickell');
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(form).toBeHidden();
    const details = admin.getByRole('dialog', { name: title });
    await expect(details.getByText('Brickell')).toBeVisible();

    const page = await open(maya, `/calendar?event=${await sql(`SELECT id FROM events WHERE title = ${q(title)}`)}`);
    await expect(page.getByRole('dialog', { name: title }).getByText('Brickell')).toBeVisible();

    await details.getByRole('button', { name: 'Delete' }).click();
    await admin.getByRole('dialog', { name: `Delete “${title}”?` }).getByRole('button', { name: 'Delete' }).click();
    await expect(row).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('This event is no longer in the calendar.')).toBeVisible();
});
