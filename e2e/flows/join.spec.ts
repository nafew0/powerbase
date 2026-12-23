import type { Page } from '@playwright/test';
import { codeFor, expect, mailTo, q, sql, test, unique } from '../support/test';
import { picture } from '../support/files';

// Joining is the only door into PowerBase: QR code, email code, questions, waiting, an admin's decision.

async function enterCode(page: Page, email: string, subject?: RegExp) {
    await page.getByLabel('Six-digit code').fill(await codeFor(email, subject));
    await page.getByRole('button', { name: 'Verify code' }).click();
}
const go = (page: Page) => page.getByRole('button', { name: 'Continue', exact: true }).click();
/** The answer form of one applicant. Other tests have applicants waiting too. */
const decide = (page: Page, name: string) => page.locator('form').filter({ has: page.getByLabel(`Reason for ${name}`) });
const confirm = (page: Page, action: string) => page.getByRole('dialog').getByRole('button', { name: action, exact: true }).click();

test('from a QR code to the feed @phone', async ({ member, open }) => {
    test.slow();
    const word = unique(), code = `qr-${word}`, name = `Jules ${word}`, email = `jules.${word}@example.test`;
    await sql(`INSERT INTO qr_sources (code, label) VALUES (${q(code)}, ${q(`Meetup ${word}`)})`);

    const page = await open(null, `/join?src=${code}`);
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Send code' }).click();
    await enterCode(page, email);

    await page.getByLabel('Full name').fill(name);
    await page.locator('input[type=file]').setInputFiles(picture('me.png'));
    await expect(page.getByRole('button', { name: 'Change photo' })).toBeVisible();
    await go(page);
    await page.getByRole('button', { name: 'Both', exact: true }).click();
    await go(page);
    await page.getByRole('button', { name: 'SFLBL', exact: true }).click();
    await go(page);
    await page.getByLabel('Trade or subject').selectOption('Videographer');
    await page.getByLabel('Primary area').selectOption('Miami');
    await go(page);
    await page.getByLabel(/Write one or two sentences/).fill('I will film one member business a month for free.');
    await go(page);
    await page.getByLabel('How did you hear about PowerBase?').fill('The Miami meetup');
    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible();

    await test.step('while waiting: the rules can be read, everything else is closed', async () => {
        await page.getByRole('link', { name: /Community rules/ }).click();
        await expect(page.getByRole('heading', { name: /rules/i, level: 1 })).toBeVisible();
        for (const path of ['/', '/directory', '/messages', '/leaderboard', '/requests']) {
            await page.goto(path);
            await expect(page).toHaveURL(/\/join$/);
        }
        await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible();
        await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
    });

    const admin = await open(await member({ name: 'Dylan', role: 'admin' }), '/admin/applications');
    await expect(admin.getByRole('heading', { name })).toBeVisible();
    await expect(admin.getByText(`Meetup ${word}`)).toBeVisible();
    await decide(admin, name).getByRole('button', { name: 'Approve' }).click();
    await confirm(admin, 'Approve');
    await expect(admin.getByText(`${name} approved. Email sent.`)).toBeVisible();
    await expect(admin.getByRole('heading', { name })).toHaveCount(0);

    // The waiting page opens PowerBase by itself.
    await expect(page.getByRole('heading', { name: 'Welcome back, Jules' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('button', { name: 'Write something...' })).toBeVisible();
    await mailTo(email, /welcome|approved/i);
});

test('an invited member skips the queue with a short welcome @phone', async ({ member, open }) => {
    test.slow();
    const word = unique(), name = `Lexi ${word}`, email = `lexi.${word}@example.test`;
    const dylan = await member({ name: 'Dylan', role: 'admin' });
    const admin = await open(dylan, '/admin/invites');
    await admin.getByLabel('Full name').fill(name);
    await admin.getByLabel('Email address').fill(email);
    await admin.getByRole('button', { name: 'DFWBL', exact: true }).click();
    await admin.getByRole('button', { name: 'Send invitation' }).click();
    await expect(admin.getByText('Invitation sent.')).toBeVisible();

    const page = await open(null, '/join');
    await page.getByRole('button', { name: 'I have a code' }).click();
    await page.getByLabel('Email address').fill(email);
    await enterCode(page, email, /invited/i);
    await expect(page.getByText('Welcome to PowerBase')).toBeVisible();
    await expect(page.getByLabel('Full name')).toHaveValue(name);
    await go(page);
    await page.getByRole('button', { name: 'Find services' }).click();
    // No leagues, no "what do you add" and no waiting: the admin chose already.
    await page.getByRole('button', { name: 'Enter PowerBase' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome back, Lexi' })).toBeVisible();

    await page.goto('/profile');
    await expect(page.getByText(`Invited by ${dylan.name}`)).toBeVisible();
    await expect(page.getByText(/Unlocks at 7 days/)).toHaveCount(0);
    await admin.reload();
    await expect(admin.getByRole('button', { name: `Resend the invitation to ${name}` })).toHaveCount(0);
});

test('a declined applicant reads the reason and stays outside @phone', async ({ member, open }) => {
    const rory = await member({ name: 'Rory', status: 'applicant' });
    const reason = 'Your business is outside our four areas.';
    const admin = await open(await member({ name: 'Dylan', role: 'admin' }), '/admin/applications');
    await admin.getByLabel(`Reason for ${rory.name}`).fill(reason);
    await decide(admin, rory.name).getByRole('button', { name: 'Decline' }).click();
    await confirm(admin, 'Decline');
    await expect(admin.getByText(`${rory.name} declined. Email sent.`)).toBeVisible();

    const page = await open(rory, '/');
    await expect(page.getByRole('heading', { name: 'Application declined' })).toBeVisible();
    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByRole('link', { name: /Community rules/ })).toHaveCount(0);
    expect((await mailTo(rory.email, /application/i)).text).toContain(reason);
});

test('a member signs in with a code from an email, and out again @phone', async ({ member, open }) => {
    const maya = await member({ name: 'Maya' });
    const page = await open(null, '/');
    await expect(page.getByRole('heading', { name: 'Sign in to PowerBase' })).toBeVisible();
    await page.getByLabel('Email address').fill(maya.email);
    await page.getByRole('button', { name: 'Send code' }).click();
    await page.getByLabel('Six-digit code').fill('000000');
    await page.getByRole('button', { name: 'Verify code' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await enterCode(page, maya.email);
    await expect(page.getByRole('heading', { name: 'Welcome back, Maya' })).toBeVisible();
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
});
