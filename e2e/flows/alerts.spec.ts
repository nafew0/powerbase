import { done, expect, job, leagueId, mailTo, newTrade, q, rows, skipCelebrations, sql, test, unique, writeComment, writePost, type Member, type Page } from '../support/test';

interface Alert { type: string; title: string; link: string }
const alertsOf = (who: Member) => rows<Alert>(`SELECT type, title, link FROM notifications WHERE user_id = ${q(who.id)} ORDER BY created_at DESC`);

test('an alert arrives live and opens the comment it is about @phone', async ({ member, open }) => {
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const { id } = await writePost(maya, `Numbers ${unique()}`);
    const page = await open(maya);
    // A phone has Alerts in the bar below, a wider screen a bell with a list.
    const phone = page.viewportSize()!.width < 1024;
    const bell = (words: string) => phone ? page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: words ? `${words} Alerts` : 'Alerts', exact: true })
        : page.getByRole('button', { name: words ? `Alerts, ${words}` : 'Alerts', exact: true });
    await expect(bell('')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Write something...' })).toBeVisible();
    await writeComment(arif, id, 'Lovely numbers, how did you do it?');
    await expect(bell('1 unread')).toBeVisible();

    await bell('1 unread').click();
    const list = phone ? page.getByRole('main') : page.getByRole('dialog', { name: 'Alerts' });
    await list.getByRole('link', { name: new RegExp(`Unread\\. Comment: .*${arif.name}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/post/${id}`));
    await expect(page.getByText('Lovely numbers, how did you do it?')).toBeInViewport();
    await expect(bell('')).toBeVisible();

    await writeComment(arif, id, 'And what comes next for you?');
    await page.goto('/alerts');
    await expect(page.getByRole('main').getByText('1 unread', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Mark all read' }).click();
    await expect(page.getByText('You are up to date.')).toBeVisible();
});

test('switched off means off, and what stays on is emailed', async ({ member, open }) => {
    test.slow();
    const [maya, arif] = await Promise.all([member({ name: 'Maya' }), member({ name: 'Arif' })]);
    const { id } = await writePost(maya, `Quiet ${unique()}`);
    const own = await writeComment(maya, id, 'My own question under my own post.');
    const page = await open(maya, '/settings?tab=notifications');
    const comments = page.getByRole('switch', { name: 'Comments: alert' });
    await expect(comments).toBeChecked();
    await comments.click();
    await expect(comments).not.toBeChecked();
    await expect.poll(() => sql(`SELECT notify_comments FROM notification_preferences WHERE user_id = ${q(maya.id)}`)).toBe('f');

    await writeComment(arif, id, 'A comment nobody should be told about.');
    await done(arif.api.from('comments').insert({ author_id: arif.id, post_id: id, parent_comment_id: own.id, content: 'An answer to your question.' }).select('id').single());
    await page.goto('/alerts');
    await expect(page.getByRole('link', { name: /Reply: / })).toBeVisible();
    await expect(page.getByRole('link', { name: /Comment: / })).toHaveCount(0);
    // The API sends waiting emails twice a minute.
    const mail = await mailTo(maya.email, /repl|answer/i);
    expect(mail.text).toContain('/post/');
});

/** Opens one alert after the other and looks for a page that says the thing is not there. */
async function openEach(page: Page, who: Member, wanted: string[]) {
    const alerts = await alertsOf(who);
    expect([...new Set(alerts.map(alert => alert.type))].sort(), `alerts of ${who.first}`).toEqual([...wanted].sort());
    for (const alert of alerts.filter((one, index) => alerts.findIndex(other => other.type === one.type) === index)) {
        await test.step(`${alert.type}: ${alert.title}`, async () => {
            if (alert.type === 'new_message') {
                // Chat has its own count and list. This one exists for emails and phones, and its link has to work too.
                await page.goto(alert.link);
                await expect(page.getByRole('log').getByText('Hello Maya')).toBeVisible();
                return;
            }
            await page.goto('/alerts');
            const row = page.getByRole('link').filter({ hasText: alert.title }).first();
            const to = await row.getAttribute('href');
            await row.click();
            await expect(page).toHaveURL(url => `${url.pathname}${url.search}`.startsWith(to!.split(/[?#]/)[0]));
            await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
            await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0);
            await expect(page.getByText(/not found|not available|no longer in the calendar|not here any ?more|did not load|could not be loaded/i)).toHaveCount(0);
        });
    }
}

test('every kind of alert leads to a page that opens', async ({ member, open }) => {
    test.setTimeout(400_000);
    const { ids, trade, area } = await newTrade();
    const [maya, arif, dylan, rory, nia] = await Promise.all([
        member({ name: 'Maya', daysAgo: 8 }), member({ name: 'Arif', listing: { trade, area } }), member({ name: 'Dylan', role: 'admin' }), member({ name: 'Rory', status: 'applicant' }),
        member({ name: 'Nia' }),
    ]);

    // Everything below goes through the triggers, functions and jobs that write these alerts in real life.
    const { id: post } = await writePost(maya, `All alerts ${unique()}`);
    const { id: arifs } = await writePost(arif, `Arif asks ${unique()}`);
    const mine = await writeComment(maya, arifs, 'I would ask three people first.');
    await writeComment(arif, post, 'Good question, Maya!');
    await writeComment(arif, arifs, `What would you do, @${maya.username}?`);
    await done(arif.api.from('comments').insert({ author_id: arif.id, post_id: arifs, parent_comment_id: mine.id, content: 'I did, and they agree.' }).select('id').single());
    await done(arif.api.rpc('toggle_reaction', { p_user_id: arif.id, p_reactable_type: 'post', p_reactable_id: post, p_reaction_type: 'clap' }));
    await done(arif.api.from('follows').insert({ follower_id: arif.id, following_id: maya.id }).select('follower_id').single());
    await done(arif.api.from('messages').insert({ sender_id: arif.id, recipient_id: maya.id, content: 'Hello Maya' }).select('id').single());

    const request = await done(maya.api.rpc('send_request', { p_league: ids.league, p_trade: ids.trade, p_market: ids.area, p_details: 'A film for my café opening in June.', p_first: null as unknown as string }));
    await done(arif.api.rpc('express_interest', { p_request: request, p_note: 'I am free that week.' }));
    await done(dylan.api.rpc('recommend_member', { p_request: request, p_member: arif.id }));
    await sql(`UPDATE service_requests SET created_at = created_at - interval '73 hours', opens_at = opens_at - interval '73 hours', closes_at = closes_at - interval '73 hours', first_interest_at = first_interest_at - interval '73 hours' WHERE id = ${q(request)}`);
    await job('run_request_jobs()');

    // A classroom of their own, so the event and the announcement reach nobody else.
    const [{ id: room }] = await rows<{ id: string }>(`SELECT gen_random_uuid() AS id`);
    await sql(`INSERT INTO groups (id, slug, name, kind, layout_mode, is_private, created_by) VALUES (${q(room)}, ${q(`room-${unique()}`)}, 'Alert class', 'classroom', 'learn', true, ${q(dylan.id)});
        INSERT INTO group_members (group_id, user_id) VALUES (${q(room)}, ${q(maya.id)}) ON CONFLICT DO NOTHING;`);
    const event = await done(dylan.api.from('events').insert({ title: 'First class', start_time: new Date(Date.now() + 40 * 60_000).toISOString(), end_time: new Date(Date.now() + 100 * 60_000).toISOString(), is_virtual: true, group_id: room, created_by: dylan.id }).select('id').single());
    await done(maya.api.from('event_attendees').insert({ event_id: event.id, user_id: maya.id, status: 'going' }).select('event_id').single());
    await job('remind_events()');
    await done(dylan.api.from('announcements').insert({ title: 'Class starts', content: 'Bring a pen.', scope: 'group', group_id: room, created_by: dylan.id }).select('id').single());

    await done(maya.api.rpc('report_points', { p_message: 'My comment did not earn anything.' }));
    await done(dylan.api.rpc('admin_answer_points_report', { p_report: await sql(`SELECT id FROM point_reports WHERE user_id = ${q(maya.id)}`), p_answer: 'It was under your own post.' }));
    // Nia posted yesterday and not today, and it is 8 pm in New York.
    await sql(`INSERT INTO posts (author_id, group_id, title, content, created_at) VALUES (${q(nia.id)}, ${q(await leagueId('sflbl'))}, 'Yesterday', '<p>One</p>', now() - interval '1 day')`);
    await job(`remind_streaks(et_midnight(et_day(now())) + interval '20 hours 5 minutes')`);
    await job('run_week_one_checks()');
    await done(arif.api.rpc('report_item', { p_kind: 'comment', p_target: mine.id, p_reason: 'other', p_note: 'Not kind.' }));
    await done(dylan.api.rpc('moderate_item', { p_kind: 'member', p_target: maya.id, p_action: 'warn', p_reason: 'Please be kind.' }));
    await sql(`SELECT review_application(${q(dylan.id)}, ${q(rory.id)}, true, '')`);

    const page = await open(maya, '/alerts');
    await skipCelebrations(page);
    const conversation = ['new_comment', 'mention', 'comment_reply', 'new_reaction', 'new_follower', 'new_message'];
    await openEach(page, maya, [...conversation, 'request_interest', 'request_recommendation', 'request_follow_up', 'new_event', 'event_reminder', 'announcement',
        'points_report', 'week_one', 'moderation_notice']);
    const arifPage = await open(arif, '/alerts');
    await skipCelebrations(arifPage);
    await openEach(arifPage, arif, ['new_comment', 'request_open']);
    await openEach(await open(dylan, '/alerts'), dylan, ['content_report']);
    const nias = await open(nia, '/alerts');
    await skipCelebrations(nias);
    await openEach(nias, nia, ['streak_reminder']);
    const rorys = await open(rory, '/alerts');
    await expect(rorys.getByText('Welcome to PowerBase').first()).toBeVisible();
    await openEach(rorys, rory, ['application_decision']);
});
