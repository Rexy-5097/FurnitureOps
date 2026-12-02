import { expect, test } from '@playwright/test';

test.describe('public storefront', () => {
  test('home page shows the hero and links to the shop', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Honest design.');
    await expect(page.getByRole('search').first()).toBeVisible();
    await page.getByRole('link', { name: 'Shop all', exact: true }).first().click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.getByRole('heading', { name: 'Everything on the floor' })).toBeVisible();
  });

  test('search filters live in the URL and show an empty state', async ({ page }) => {
    await page.goto('/shop?q=zz-no-such-piece');
    await expect(page.getByRole('searchbox', { name: 'Search pieces' })).toHaveValue('zz-no-such-piece');
    await expect(page.getByText(/No pieces match|The floor is being restocked/)).toBeVisible();
  });

  test('unknown URLs get the branded 404', async ({ page }) => {
    const response = await page.goto('/this-room-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('This room');
  });
});

test.describe('protected routes (middleware)', () => {
  for (const path of ['/dashboard', '/admin', '/admin/audit']) {
    test(`${path} redirects signed-out visitors to sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/%2F/g, '(%2F|/)')}`));
      await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    });
  }
});
