import { expect, test } from '@playwright/test';
import { fakePng, tinyPng } from './fixtures';

test.describe('lab studio: protected route, Zod and Server Action upload', () => {
  test('guests are sent to sign-in, staff can add a piece with a photo', async ({ page }) => {
    await page.goto('/lab/studio');
    await expect(page).toHaveURL(/\/lab\/sign-in\?next=%2Flab%2Fstudio/);

    await page.getByRole('button', { name: /Showroom staff/ }).click();
    await expect(page).toHaveURL(/\/lab\/studio$/);
    await expect(page.getByRole('heading', { name: 'Manage the floor' })).toBeVisible();

    // Empty submit → client-side Zod errors.
    await page.getByRole('button', { name: 'Add to the floor' }).click();
    await expect(page.getByText('Name needs at least 3 characters')).toBeVisible();
    await expect(page.getByText('Price must be greater than 0')).toBeVisible();

    // A file that claims to be PNG but isn't is rejected on the server by byte sniffing.
    const name = `E2E Chair ${Date.now()}`;
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Origin', { exact: true }).fill('Pune, India');
    await page.getByLabel('Material', { exact: true }).fill('Teak');
    await page.getByLabel('Price (₹)').fill('45000');
    await page.locator('input[type="file"][name="photo"]').setInputFiles(fakePng);
    await page.getByRole('button', { name: 'Add to the floor' }).click();
    await expect(page.getByText('That file is not a PNG, JPG or WebP image.')).toBeVisible();

    // A real PNG goes through the Server Action and is stored with the piece.
    await page.locator('input[type="file"][name="photo"]').setInputFiles(tinyPng);
    await page.getByRole('button', { name: 'Add to the floor' }).click();
    await expect(page.getByText(`“${name}” is on the floor.`)).toBeVisible();

    await page.getByRole('link', { name: 'View it' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    const photo = page.getByRole('img', { name });
    await expect(photo).toBeVisible();
    await expect(photo).toHaveAttribute('src', /api%2Flab%2Fmedia|api\/lab\/media/);
  });
});

test.describe('lab i18n: locale routing', () => {
  test.use({ locale: 'fr-FR' });

  test('/lab/i18n follows Accept-Language and switches language', async ({ page }) => {
    await page.goto('/lab/i18n');
    await expect(page).toHaveURL(/\/lab\/i18n\/fr$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Des meubles faits pour durer');
    await expect(page.locator('main')).toHaveAttribute('lang', 'fr');

    await page.getByRole('link', { name: 'हिन्दी' }).click();
    await expect(page).toHaveURL(/\/lab\/i18n\/hi$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('टिकाऊ फ़र्नीचर, सच्चा स्टॉक');

    // Unsupported language codes go to the visitor's saved/preferred language.
    await page.goto('/lab/i18n/de');
    await expect(page).toHaveURL(/\/lab\/i18n\/hi$/);
  });
});

test.describe('lab state: Redux Toolkit + Axios', () => {
  test('the quote builder dispatches actions and derives totals', async ({ page }) => {
    await page.goto('/lab/state');
    const add = page.getByRole('button', { name: /^Add .+ to quote$/ }).first();
    await expect(add).toBeVisible(); // catalogue loaded by the Axios thunk
    await add.click();
    await add.click();
    await expect(page.getByText('quote/addLine').first()).toBeVisible();
    await expect(page.getByText('quote/fetchCatalogue/fulfilled')).toBeVisible();
    await expect(page.locator('dl').getByText('Units').locator('xpath=..')).toContainText('2');
  });
});
