import { expect, test } from '@playwright/test';
import { tinyPng } from './fixtures';

/**
 * Full inventory lifecycle against a real Supabase project. Needs an admin
 * account in TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD; skipped otherwise.
 * It creates, edits and deletes one uniquely named piece.
 */
const email = process.env.TEST_ADMIN_EMAIL;
const password = process.env.TEST_ADMIN_PASSWORD;

test.describe('studio dashboard (real Supabase)', () => {
  test.skip(!email || !password, 'Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD to run against a real Supabase project');

  test('admin can sign in, then create, edit and delete a piece', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel('Email address').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/); // back to where the middleware sent us from
    await expect(page.getByRole('heading', { name: 'Console' })).toBeVisible();

    await page.goto('/dashboard');
    const name = `E2E Piece ${Date.now()}`;
    await page.getByRole('button', { name: 'Add a piece' }).first().click();
    const dialog = page.locator('form').filter({ has: page.getByText('Photo') });
    await dialog.locator('input[type="file"]').setInputFiles(tinyPng);
    await page.getByPlaceholder('e.g. Eames Lounge Chair').fill(name);
    await page.getByPlaceholder('e.g. Denmark').fill('Test Lab');
    await page.getByPlaceholder('0.00').fill('99');
    await page.getByPlaceholder('0', { exact: true }).fill('5');
    await page.getByRole('button', { name: 'Save Item' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeVisible();

    await page.getByRole('button', { name: `Edit ${name}` }).click();
    await page.getByPlaceholder('0', { exact: true }).fill('4');
    await page.getByRole('button', { name: 'Save Item' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}` })).toContainText('4 in stock');

    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: `Edit ${name}` }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}` })).toHaveCount(0);
  });
});
