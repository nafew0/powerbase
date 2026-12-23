import { done, expect, job, newTrade, q, sql, test } from '../support/test';

/** Everything about one request happened this much earlier. */
const age = (id: string, time: string) => sql(`UPDATE service_requests SET created_at = created_at - interval '${time}', opens_at = opens_at - interval '${time}',
    closes_at = closes_at - interval '${time}', first_interest_at = first_interest_at - interval '${time}' WHERE id = ${q(id)}`);

test('a request goes to the badge holder, then to everyone, and ends with a connection @phone', async ({ member, open }) => {
    test.slow();
    const { trade, area, ids } = await newTrade();
    const [maya, arif, rosa] = await Promise.all([
        member({ name: 'Maya' }),
        member({ name: 'Arif', listing: { trade, area, phone: '(305) 555-0134' } }),
        member({ name: 'Rosa', listing: { trade, area, phone: '(305) 555-0177' } }),
    ]);
    await sql(`INSERT INTO trade_badges (group_id, trade_id, user_id) VALUES (${q(ids.league)}, ${q(ids.trade)}, ${q(arif.id)})`);

    const page = await open(maya, '/requests?tab=new');
    await page.getByLabel('Trade').selectOption(trade);
    await page.getByLabel('Area').selectOption(area);
    await expect(page.getByText(`${arif.name} gets this first`)).toBeVisible();
    await page.getByLabel('What do you need?').fill('Call me at 305 555 0101 about a film.');
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByLabel('What do you need?').fill('One short film for my café opening on the twelfth.');
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByText(`Sent to ${arif.name}.`, { exact: false })).toBeVisible();
    const id = page.url().split('/').pop()!;

    const arifs = await open(arif, '/requests');
    const rosas = await open(rosa, '/requests?tab=for-me');
    await test.step('for a day only the badge holder sees it', async () => {
        await expect(arifs.getByRole('tab', { name: /For me/, selected: true })).toBeVisible();
        await expect(arifs.getByRole('link', { name: trade })).toBeVisible();
        await expect(rosas.getByText('No requests for you right now.', { exact: false })).toBeVisible();
        await rosas.goto(`/requests/${id}`);
        await expect(rosas.getByText('This request is not available.', { exact: false })).toBeVisible();
    });
    await test.step('after 24 hours it opens to the others, and Rosa hears of it', async () => {
        await age(id, '25 hours');
        await job('run_request_jobs()');
        await rosas.goto('/alerts');
        await rosas.getByRole('link', { name: new RegExp(`Request: .*`) }).first().click();
        await expect(rosas).toHaveURL(new RegExp(`/requests/${id}$`));
        await rosas.getByLabel('Can you help?').fill('I am free that week and I live two streets away.');
        await rosas.getByRole('button', { name: 'Interested' }).click();
        await expect(rosas.getByText('Now it is their turn.', { exact: false })).toBeVisible();
        // Never the buyer's own contact details
        await expect(rosas.getByText(maya.email)).toHaveCount(0);
    });
    await test.step('the buyer sees the note and how to reach her, without a reload', async () => {
        await expect(page.getByText('I am free that week and I live two streets away.')).toBeVisible();
        await expect(page.getByRole('link', { name: /\(305\) 555-0177/ })).toBeVisible();
        await expect(page.getByRole('link', { name: `Message ${rosa.name}` })).toBeVisible();
    });
    await test.step('three days later comes the question', async () => {
        await age(id, '3 days');
        await job('run_request_jobs()');
        await page.reload();
        await expect(page.getByRole('heading', { name: 'Have you talked to anyone?' })).toBeVisible();
        await page.getByRole('button', { name: 'Yes', exact: true }).click();
        await page.getByRole('radio', { name: rosa.name }).check();
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page.getByText('Good to hear.', { exact: false })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Have you talked to anyone?' })).toHaveCount(0);
    });
    await test.step('close it', async () => {
        await page.getByRole('button', { name: 'Close request' }).click();
        const dialog = page.getByRole('dialog', { name: 'Close this request' });
        await expect(dialog.getByRole('radio', { name: 'I connected with someone' })).toBeChecked();
        await dialog.getByRole('button', { name: 'Close request' }).click();
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('button', { name: 'Close request' })).toHaveCount(0);
        expect(await sql(`SELECT close_reason, connected_with FROM service_requests WHERE id = ${q(id)}`)).toBe(`connected|${rosa.id}`);
    });
});

test('with three open requests the form says to close one first', async ({ member, open }) => {
    const { ids, trade, area } = await newTrade();
    const maya = await member({ name: 'Maya' });
    for (const need of ['a film for my café', 'photos of the menu', 'a clip for the window']) {
        await done(maya.api.rpc('send_request', { p_league: ids.league, p_trade: ids.trade, p_market: ids.area, p_details: `I need ${need} in June.`, p_first: null as unknown as string }));
    }
    const page = await open(maya, '/requests?tab=new');
    await expect(page.getByText('You have 3 open requests. Close one to send another.')).toBeVisible();
    await page.getByRole('button', { name: 'See my requests' }).click();
    await page.getByRole('link', { name: trade }).first().click();
    await page.getByRole('button', { name: 'Close request' }).click();
    const dialog = page.getByRole('dialog', { name: 'Close this request' });
    await dialog.getByRole('radio', { name: 'I no longer need this' }).check();
    await dialog.getByRole('button', { name: 'Close request' }).click();
    await expect(dialog).toBeHidden();
    await page.goto('/requests?tab=new');
    await page.getByLabel('Trade').selectOption(trade);
    await page.getByLabel('Area').selectOption(area);
    await expect(page.getByText(`Nobody offers this in ${area} yet`)).toBeVisible();
});

test('an admin recommends someone for a request', async ({ member, open }) => {
    const { ids, trade, area } = await newTrade();
    const [maya, noah, dylan] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Noah', listing: { trade, area } }), member({ name: 'Dylan', role: 'admin' })]);
    const id = await done(maya.api.rpc('send_request', { p_league: ids.league, p_trade: ids.trade, p_market: ids.area, p_details: 'A counter and a sink for my second shop.', p_first: null as unknown as string }));
    const admin = await open(dylan, '/admin/requests');
    await admin.getByRole('button', { name: `Recommend a member for ${maya.name}` }).click();
    await admin.getByLabel('Search members').fill(noah.name);
    await admin.getByRole('button', { name: `Choose ${noah.name}` }).click();
    await expect(admin.getByRole('dialog')).toBeHidden();
    const page = await open(maya, `/requests/${id}`);
    await expect(page.getByText(`Recommended by ${dylan.name}`)).toBeVisible();
    await expect(page.getByRole('link', { name: noah.name, exact: true })).toBeVisible();
});
