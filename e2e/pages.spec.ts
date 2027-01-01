// Getting around: the page of a habit, the back button of the browser, names, and the library.
import { expect, test } from './fixtures.ts';

test.describe('with a year behind it', () => {
  test.use({ settings: { HP_MODE: 'demo' } });
  test('a click on a habit shows how it has been going, and only then leads to its settings', async ({ app, page }) => {
    await app.row('Creative writing').locator('.row').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Creative writing' })).toBeVisible();
    const days = page.locator('.calendar .look');
    await expect(days).toHaveCount(30);
    await app.button('90 days').click();
    await expect(days).toHaveCount(90);
    await expect(app.button('90 days')).toHaveAttribute('aria-pressed', 'true');
    await app.button('Update habit settings').click();
    await expect(page.getByRole('tab', { name: /Track/ })).toBeVisible();
    await page.goBack();
    await expect(page.locator('.calendar')).toBeVisible();
    await page.goBack();
    await expect(page.locator('.habits li')).toHaveCount(5);
  });
});

test('the back button of the browser, and a reload', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.addFromLibrary('Body', 'Floss');
  await app.button(/^New habit/).click();
  await page.goBack();
  await expect(app.row('Floss')).toBeVisible();
  await app.row('Floss').locator('.row').click();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Floss' })).toBeVisible();
  await app.button('Update habit settings').click();
  await app.button('Save habit').click();
  await expect(page.locator('.calendar'), 'back to where it was opened').toBeVisible();
  await app.button('My puck').click();
  await app.button('Add another puck').click();
  await app.button('Start another virtual puck').click();
  await page.goBack();
  await expect(app.row('Floss')).toBeVisible();
  await expect(page.locator('.sim'), 'the one that was not added is gone').toHaveCount(1);
});

test('names are headlines until they are clicked', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.addFromLibrary('Body', 'Floss');
  const title = (name: string) => page.getByRole('heading', { level: 1, name });
  await expect(page.locator('main input[type=text], main textarea')).toHaveCount(0);
  await title('Desk').getByRole('button').click();
  await expect(app.nameField).toBeFocused();
  await app.nameField.fill('Kitchen');
  await app.nameField.press('Enter');
  await expect(title('Kitchen')).toBeVisible();
  await expect(app.button('Use Kitchen')).toBeVisible();
  await title('Kitchen').getByRole('button').click();
  await app.nameField.fill('Nonsense');
  await app.nameField.press('Escape');
  await expect(title('Kitchen')).toBeVisible();

  await app.row('Floss').locator('.row').click();
  await app.rename('Teeth');
  await app.button('60 days').click();
  await expect(title('Teeth'), 'leaving the field is enough').toBeVisible();
  await app.button('Update habit settings').click();
  await expect(app.nameField).toHaveCount(0);
});

test('the library lists what is about to be added', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.button(/^Pick from the library/).click();
  const chosen = page.getByRole('list', { name: 'Chosen so far' });
  await app.choose('Body');
  await app.button(/^Floss/).click();
  await app.choose('Mind');
  await app.button(/^Read/).click();
  await expect(chosen.getByRole('listitem')).toHaveText(['Floss', 'Read']);
  await app.button('Do not add Floss').click();
  await app.button('Add 1 habit').click();
  await expect(app.row('Read')).toBeVisible();
  await expect(app.row('Floss')).toHaveCount(0);
});
