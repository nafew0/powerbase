import { test, expect } from '@playwright/test';
import { openPasswordForm } from './sign-in';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

// PowerBase's admin pages on a local stack with supabase/seed.sql. The login comes from
// scripts/dev/create-local-admin.sh (server/.env). With the dev server running:
//   ROOST_LOCAL_TESTS=true PLAYWRIGHT_BASE_URL=http://localhost:5174 LOCAL_ADMIN_EMAIL=… LOCAL_ADMIN_PASSWORD=… npx playwright test e2e/local-admin.spec.ts
const email = process.env.LOCAL_ADMIN_EMAIL || 'admin@example.test';
const password = process.env.LOCAL_ADMIN_PASSWORD;
const localOrigin = process.env.PLAYWRIGHT_BASE_URL;
const enabled = process.env.ROOST_LOCAL_TESTS === 'true' && password && localOrigin && ['127.0.0.1', 'localhost'].includes(new URL(localOrigin).hostname);

test.describe('Isolated local administration', () => {
  test.skip(!enabled, 'Explicit local fixture installation required');
  test.beforeEach(async ({ page }) => {
    await openPasswordForm(page);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password!);
    // Again when the auth server ran out of time, as a person would
    await expect(async () => {
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page).toHaveURL(/\/$/, { timeout: 12000 });
    }).toPass();
  });

  test('Today shows what waits and the week, without external avatars', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText('Applications', { exact: false }).first()).toBeVisible();
    await expect(page.getByRole('main')).toContainText('Maya Reyes');
    expect(await page.locator('img[src*="ui-avatars.com"]').count()).toBe(0);
  });

  test('management routes load and member search filters the actual records', async ({ page }) => {
    test.setTimeout(90000);
    for (const [route, heading] of [
      ['metrics', 'Weekly metrics'], ['applications', 'Applications'], ['invites', 'Email invitations'], ['qr', 'QR codes'], ['users', 'Members'],
      ['leagues', 'Leagues, trades and markets'], ['badges', 'Badges and verification'], ['points', 'Points'], ['week-one', 'First weeks'],
      ['requests', 'Service requests'], ['reports', 'Reports'], ['content', 'Posts and comments'], ['categories', 'Categories'], ['library', 'Library'],
      ['announcements', 'Announcements'], ['backups', 'Backups'], ['site-settings', 'Site settings'],
    ]) {
      await page.goto(`/admin/${route}`);
      await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
      // Without backup storage that page says so
      if (route !== 'backups') await expect(page.getByText('did not load', { exact: false }).filter({ visible: true })).toHaveCount(0);
    }
    await page.goto('/admin/users');
    await page.getByPlaceholder('Name or username').fill('Maya Reyes');
    await expect(page.getByRole('cell', { name: /@maya$/ })).toBeVisible();
    await expect(page.getByRole('cell', { name: /@noah$/ })).toHaveCount(0);
  });

  test('site settings persist', async ({ page }) => {
    await page.goto('/admin/site-settings');
    await expect(page.getByPlaceholder('My Community')).toHaveValue('PowerBase');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByPlaceholder('My Community')).toHaveValue('PowerBase');
  });

  test('a real database backup can be created and downloaded', async ({ page }) => {
    test.skip(process.env.LOCAL_BACKUP_TESTS !== 'true', 'Needs backup storage and pg_dump beside the API');
    test.setTimeout(60000);
    await page.goto('/admin/backups');
    await page.getByRole('button', { name: /^(Create|Make a) backup/i }).click();
    await expect(page.getByText(/Backup completed|backup is ready/i)).toBeVisible({ timeout: 30000 });
    const download = page.waitForEvent('download');
    await page.getByTitle('Download backup').first().click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^backup-.*\.sql\.gz$/);
    expect(gunzipSync(await readFile((await file.path())!)).toString('utf8')).toContain('CREATE TABLE');
  });
});
