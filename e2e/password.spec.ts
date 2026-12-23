import { openPasswordForm } from './sign-in';
import { expect, PASSWORD, test } from './support/test';

// Only in a build with VITE_FEATURE_PASSWORD_AUTH on (the "password" project of
// playwright.local.config.ts). A release has these screens off: flows/release.spec.ts.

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
