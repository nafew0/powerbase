import type { Page } from '@playwright/test';

/** Sign-in starts with an email code (P3). The password form is one press away. */
export async function openPasswordForm(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Use a password', exact: true }).click();
}
