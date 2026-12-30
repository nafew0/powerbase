import { openPasswordForm } from './sign-in';
import { codeFor, expect, mailTo, PASSWORD, test, unique } from './support/test';

// The "password" project of playwright.local.config.ts. A release has the same password
// screens, without the sign-up page: flows/release.spec.ts.

test('a member signs in with a password', async ({ member, open }) => {
    const maya = await member({ name: 'Maya' });
    const page = await open(null, '/login');
    await openPasswordForm(page);
    await page.getByLabel('Email', { exact: true }).fill(maya.email);
    await page.getByLabel('Password', { exact: true }).fill('not-this-one');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByText('Invalid login credentials')).toBeVisible();
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Welcome back, Maya' })).toBeVisible();
});

test('a new account with a password still has to apply', async ({ member, open }) => {
    const amina = await member({ name: 'Amina', status: 'new' });
    const page = await open(null, '/login');
    await openPasswordForm(page);
    await page.getByLabel('Email', { exact: true }).fill(amina.email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/join$/);
    await expect(page.getByRole('heading', { name: 'Tell us your name' })).toBeVisible();
});

// Members join with an emailed code and have no password. The "Forgot password?" link gives them one.
test('someone who joined with a code sets a first password from the emailed link', async ({ open }) => {
    const email = `first-${unique()}@example.test`;
    const first = 'First-password-1', second = 'Second-password-2';
    const joining = await open(null, '/join');
    await joining.getByLabel('Email address').fill(email);
    await joining.getByRole('button', { name: 'Send code' }).click();
    await joining.getByLabel('Six-digit code').fill(await codeFor(email));
    await joining.getByRole('button', { name: 'Verify code' }).click();
    await expect(joining.getByRole('heading', { name: 'Tell us your name' })).toBeVisible();

    const page = await open(null, '/forgot-password');
    await page.locator('#email').fill(email);
    await page.locator('form button[type=submit]').click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    const token = /reset-password\?token=([0-9a-f]{64})/.exec((await mailTo(email, /password/i)).text)?.[1];
    expect(token).toBeTruthy();

    const choose = async (password: string) => {
        await page.goto(`/reset-password?token=${token}`);
        await page.locator('#password').fill(password);
        await page.locator('#confirmPassword').fill(password);
        await page.locator('form button[type=submit]').click();
    };
    await choose(first);
    await expect(page.getByRole('heading', { name: 'Password Reset!' })).toBeVisible();
    await page.goto(`/reset-password?token=${token}`);
    await expect(page.getByRole('heading', { name: 'Invalid or Expired Link' })).toBeVisible();

    const login = await open(null, '/login');
    await openPasswordForm(login);
    await login.getByLabel('Email', { exact: true }).fill(email);
    await login.getByLabel('Password', { exact: true }).fill(second);
    await login.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(login.getByText('Invalid login credentials')).toBeVisible();
    await login.getByLabel('Password', { exact: true }).fill(first);
    await login.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(login.getByRole('heading', { name: 'Tell us your name' })).toBeVisible();
});
