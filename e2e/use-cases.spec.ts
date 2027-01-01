// The three ways to use a puck that everything else has to serve first, see docs/planning/requirements.md.
import { expect, segment, test } from './fixtures.ts';

test.beforeEach(async ({ app }) => app.addPuck('Puck'));

test('one thing only: every tap counts', async ({ app, page }) => {
  await app.newHabit('Swear jar', ['Emotion', 'Reflection']);
  await app.button('Save habit').click();
  await expect(app.row('Swear jar')).toBeVisible();
  await page.waitForTimeout(500);
  for (let i = 0; i < 3; i++) await app.tap();
  await app.tap(0.5, 0.85); // undo
  await expect(app.row('Swear jar')).toContainText('2× today', { timeout: 9000 });
});

test('one thing only: on the fridge door it counts by itself', async ({ app, page }) => {
  await app.newHabit('Fridge', ['Body', 'Food and drink'], 'On movement');
  await app.button('Save habit').click();
  await expect(app.row('Fridge')).toBeVisible();
  await page.waitForTimeout(500);
  await app.takePuck();
  await app.button('Move the puck').click();
  await app.button('Move the puck').click(); // the same opening
  await page.waitForTimeout(3200);
  await app.button('Move the puck').click();
  await expect(app.row('Fridge')).toContainText('2× today', { timeout: 9000 });
});

test('six simple habits: one tap each', async ({ app, page }) => {
  test.slow(); // four visits to the library
  await app.addFromLibrary('Body', 'Floss', 'Coffee', 'Get some fresh air');
  await app.addFromLibrary('Practical', 'Make the bed');
  await app.addFromLibrary('Social', 'Say thank you');
  await app.addFromLibrary('Emotion', 'Write a journal');
  await expect(page.locator('.habits li')).toHaveCount(6);
  await page.waitForTimeout(800);
  for (const n of [1, 4, 6]) {
    await app.tap(...segment(n, 6));
    await app.tap(0.5, 0.3); // on to the next
  }
  await expect(page.locator('.habits li', { hasText: /Done today|[1-9]× today|[1-9] of \d+ today/ })).toHaveCount(3, { timeout: 9000 });
});

test('six with a target and a reminder: each says what you want to hear', async ({ app, page }) => {
  const time = new Date(Date.now() - 60_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  for (const [name, area, kind, how] of [
    ['Stretch', 'Body', 'Stretching', 'Time'],
    ['Write', 'Creative', 'Writing', 'Count'],
  ]) {
    await app.newHabit(name, [area, kind], how);
    await app.step('Target');
    await app.choose('Do it regularly');
    await app.choose(how === 'Count' ? 'A fixed number' : 'A fixed time');
    await app.step('Remind');
    await app.choose('Yes');
    await page.getByLabel('Time 1').fill(name === 'Write' ? time : '23:59');
    await page.getByRole('textbox', { name: /What should it say/ }).fill(`Time to ${name.toLowerCase()}!`);
    await app.button('Save habit').click();
    await expect(app.row(name)).toBeVisible();
  }
  await expect(app.button('Use Puck'), 'it calls from the edge').toHaveClass(/calls/, { timeout: 9000 });
  await app.tap(0.38, 0.76); // straight from the reminder to the number
  await app.tap(0.5, 0.76);
  await expect(app.row('Write')).toContainText('Done today', { timeout: 9000 });
  await expect(app.row('Stretch')).toContainText('Open today');
});
