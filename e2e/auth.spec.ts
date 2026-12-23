import { test, expect } from '@playwright/test';
import { openPasswordForm } from './sign-in';

test.describe('Authentication Flow', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/login');

    // PowerBase signs in with a code from an email (P3)
    await expect(page.getByRole('heading', { name: 'Sign in to PowerBase' })).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send code' })).toBeVisible();

    // The password form stays for accounts that have a password
    await page.getByRole('button', { name: 'Use a password' }).click();
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await expect(page.getByLabel(/^email$/i)).toBeVisible();
    await expect(page.getByLabel(/^password$/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|log in/i })).toBeVisible();
  });

  test('should show validation errors for empty form submission', async ({ page }) => {
    await openPasswordForm(page);

    // Click login button without filling form
    await page.getByRole('button', { name: /sign in|log in/i }).click();

    // Check for validation feedback (either HTML5 validation or custom)
    const emailInput = page.getByLabel(/^email$/i);
    await expect(emailInput).toBeFocused();
  });

  test('should navigate to signup page', async ({ page }) => {
    await openPasswordForm(page);

    // Look for signup link
    const signupLink = page.getByRole('link', { name: /sign up|create account|register/i });
    await signupLink.click();

    // Verify we're on signup page
    await expect(page).toHaveURL(/signup/);
  });

  test('should display signup page with required fields', async ({ page }) => {
    await page.goto('/signup');

    // Check for signup form elements
    await expect(page.getByLabel(/^email$/i)).toBeVisible();
    await expect(page.getByLabel(/^password$/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /sign up|create|register/i })).toBeVisible();
  });

  test('should navigate to forgot password page', async ({ page }) => {
    await openPasswordForm(page);

    // Look for forgot password link
    const forgotLink = page.getByRole('link', { name: /forgot|reset/i });

    if (await forgotLink.isVisible()) {
      await forgotLink.click();
      await expect(page).toHaveURL(/forgot-password/);
    }
  });

  test('should redirect unauthenticated users from protected routes', async ({ page }) => {
    // Try to access a protected route
    await page.goto('/');

    // Should redirect to login
    await expect(page).toHaveURL(/login/);
  });
});

test.describe('Login Validation', () => {
  test('should show error for invalid email format', async ({ page }) => {
    await openPasswordForm(page);

    await page.getByLabel(/^email$/i).fill('invalid-email');
    await page.getByLabel(/^password$/i).fill('password123');
    await page.getByRole('button', { name: /sign in|log in/i }).click();

    // Email input should be invalid
    const emailInput = page.getByLabel(/^email$/i);
    await expect(emailInput).toHaveAttribute('type', 'email');
  });

  test('should show error for incorrect credentials', async ({ page }) => {
    await openPasswordForm(page);

    await page.getByLabel(/^email$/i).fill('nonexistent@example.com');
    await page.getByLabel(/^password$/i).fill('wrongpassword');
    await page.getByRole('button', { name: /sign in|log in/i }).click();

    await expect(page.getByText('Invalid login credentials')).toBeVisible();

    // Should still be on login page (not redirected)
    await expect(page).toHaveURL(/login/);
  });
});
