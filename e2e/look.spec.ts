// Rules that hold for every page: usable without colours and without a mouse, on a phone, in every language.
import { AxeBuilder } from '@axe-core/playwright';
import { type App, expect, test } from './fixtures.ts';

/** Goes through the pages and calls `look` on each. */
async function everyPage(app: App, look: (name: string) => Promise<void>) {
  await look('first visit');
  await app.page.getByLabel('What is this HabitPuck for?').selectOption('development');
  await app.button('Save and continue').click();
  await expect(app.button('Start virtual puck')).toBeVisible();
  await look('setup');
  await app.addPuck('Desk');
  await look('empty puck');
  await app.button(/^Pick from the library/).click();
  await app.choose('Body');
  await look('library');
  await app.button('Cancel').click();
  await app.addFromLibrary('Body', 'Lights out on time');
  await look('puck');
  await app.takePuck();
  await look('puck in use');
  await app.button('Put the puck away').click();
  await app.row('Lights out').locator('.row').click();
  await expect(app.page.locator('.calendar')).toBeVisible();
  await look('habit');
  await app.button('Update habit settings').click();
  await look('form');
  await app.step('Target');
  await look('target');
  await app.step('Remind');
  await look('reminder');
  await app.step('Track');
  await app.choose('Intervals');
  await look('form with an interval timer');
  await app.button('Cancel').click();
  await app.button('Log').click();
  await look('log');
  await app.button('Settings').click();
  await look('settings');
}

test.describe('from the first visit on', () => {
  test.use({ settings: null });
  test('no page has barriers that a program can find', async ({ app, page }) => {
    await everyPage(app, async (name) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect.soft(found, name).toEqual([]);
    });
  });
});

test.describe('on a phone', () => {
  test.use({ settings: null, viewport: { width: 375, height: 800 } });
  test('nothing sticks out at the side', async ({ app, page }) => {
    await everyPage(app, async (name) => {
      const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }));
      expect(scroll, name).toBeLessThanOrEqual(width);
    });
  });
});

test('a habit can be created with the keyboard alone', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.button(/^New habit/).focus();
  await page.keyboard.press('Enter');
  await expect(app.nameField).toBeFocused();
  await page.keyboard.type('One thing');
  await page.getByRole('radio', { name: 'Body' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Mind', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: /^Focus/ }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect(app.row('One thing')).toBeVisible();
});

test('German from the very first page, names of habits included', async ({ page, app }) => {
  await expect(page.getByText('Set up your first puck')).toBeVisible();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('de');
  await expect(page.getByRole('heading', { name: 'Richte deinen ersten Puck ein' })).toBeVisible();
  await app.button('Virtuellen Puck starten').click();
  await app.button('Diesen Puck hinzufügen').click();
  await app.button(/^Aus der Bibliothek wählen/).click();
  await app.choose('Geist');
  await app.button(/^Lesen/).click();
  await app.button('1 Habit hinzufügen').click();
  await expect(app.row('Lesen')).toContainText('Geist, Lernen');
});
