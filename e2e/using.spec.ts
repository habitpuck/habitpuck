// The firmware itself, in the browser: what is done on the puck arrives in the web app.
import { expect, GO, NO, segment, test, YES } from './fixtures.ts';

test.beforeEach(async ({ app }) => app.addPuck('Desk'));

test('ticking off, undo, and correcting it in the log', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Floss');
  await page.waitForTimeout(500);
  await app.tap();
  await app.tap(0.5, 0.82); // undo
  await page.waitForTimeout(6000);
  await expect(app.row('Floss')).toContainText('Open today');
  await app.tap();
  await expect(app.row('Floss')).toContainText('Done today', { timeout: 9000 });
  await expect(page.getByText('All done for today')).toBeVisible();
  await app.button('Log').click();
  await expect(page.locator('.list li')).toHaveCount(1);
  await page.getByText('Download', { exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Habitons' }).click()]);
  expect(file.suggestedFilename()).toBe('habitpuck-habitons.csv');
  await expect(page.getByRole('link', { name: 'Progress' }), 'the menu closes').toBeHidden();
  await app.button('Delete').click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('even the shortest click counts as a tap', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Floss');
  await page.waitForTimeout(500);
  await app.takePuck();
  await app.front.click(); // pressed and released at once, like tapping a trackpad
  await expect(app.row('Floss')).toContainText('Done today', { timeout: 9000 });
});

test('ready, go, and the question at the end: only a yes counts', async ({ app, page }) => {
  test.slow(); // goes through it twice
  await app.addFromLibrary('Emotion', 'Breathe deeply');
  await app.takePuck();
  await app.button('Fast-forward').click();
  await page.waitForTimeout(500);
  for (const answer of [NO, YES]) {
    await app.tap();
    await page.waitForTimeout(1500);
    await app.tap(...GO);
    await page.waitForTimeout(3800); // 60 seconds, 20 times as fast
    await app.tap(...answer);
    await page.waitForTimeout(6000);
    await expect(app.row('Breathe deeply')).toContainText(answer === YES ? '1 of 3 today' : '0 of 3 today', { timeout: 9000 });
    await page.waitForTimeout(3000); // the result closes by itself
  }
  await app.button('Log').click();
  await expect(page.locator('.missed')).toContainText('60 s, an attempt');
});

test('several habits in a circle: a tap picks one, what is done takes its place in the log', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Floss', 'Put on sunscreen', 'Drink water');
  await page.waitForTimeout(800);
  await app.tap(...segment(2, 3));
  await expect(app.row('Put on sunscreen')).toContainText('Done today', { timeout: 9000 });
  await app.tap();
  await app.tap(...segment(3, 3));
  await expect(app.row('Drink water')).toContainText('1 of 8 today', { timeout: 9000 });
  await expect(app.row('Floss')).toContainText('Open today');
});

test('an interval timer runs through its steps', async ({ app, page }) => {
  await app.addFromLibrary('Emotion', 'Box breathing');
  await expect(app.row('Box breathing')).toContainText('8 rounds of 4 + 4 + 4 + 4 counts');
  await app.takePuck();
  await app.button('Fast-forward').click();
  await app.tap();
  await app.tap(...GO);
  await page.waitForTimeout(7500); // 128 seconds, 20 times as fast
  await app.tap(...YES);
  await expect(app.row('Box breathing')).toContainText('Done today', { timeout: 9000 });
  await app.button('Log').click();
  await expect(page.locator('.list li')).toContainText('2:08 min');
});

test('all rounds are one habiton, and a swipe calls it off', async ({ app, page }) => {
  test.slow();
  await app.newHabit('Dead hang', ['Body', 'Strength'], 'Time');
  await app.step('Target');
  await app.choose('Do it regularly');
  await app.choose('A fixed time');
  await page.getByRole('combobox', { name: 'Unit' }).selectOption('s');
  await page.getByRole('spinbutton', { name: 'How much' }).fill('60');
  await page.getByText('Several rounds in a row').click();
  await page.getByRole('spinbutton', { name: 'rounds' }).fill('2');
  await app.button('Save habit').click();
  await app.takePuck();
  await app.button('Fast-forward').click();
  await page.waitForTimeout(500);
  for (const swiped of [true, false, false]) {
    await app.tap();
    await page.waitForTimeout(800);
    await app.tap(...GO);
    await page.waitForTimeout(swiped ? 1200 : 3800); // 60 seconds, 20 times as fast
    if (swiped) await app.swipeDown();
    else await app.tap(...YES);
    await page.waitForTimeout(6500); // the result closes by itself
  }
  await expect(app.row('Dead hang')).toContainText('Done today', { timeout: 9000 });
  await app.button('Log').click();
  await expect(page.locator('.list li')).toHaveCount(2);
  await expect(page.locator('.list li').first()).toContainText('2 min');
  await expect(page.locator('.missed')).toContainText('called off');
});

test('something to avoid is noted, not celebrated', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Floss', 'Alcohol');
  await page.waitForTimeout(800);
  await app.tap(0.5, 0.82); // two halves, the second one lies at the bottom
  await app.tap(...GO); // asks first
  await expect(app.row('Alcohol')).toContainText('Happened today', { timeout: 9000 });
  await expect(app.row('Alcohol')).toContainText('1× this week');
  await expect(page.getByText('1 left for today'), 'only the other one is still to do').toBeVisible();
});

test('counting with a unit', async ({ app, page }) => {
  await app.addFromLibrary('Creative', 'Write a few hundred words');
  await expect(app.row('Write')).toContainText('500 words');
  await page.waitForTimeout(500);
  await app.tap();
  await app.tap(0.775, 0.64); // more
  await app.tap(0.5, 0.76);
  await expect(app.row('Write')).toContainText('Done today', { timeout: 9000 });
  await app.button('Log').click();
  await expect(page.locator('.list li')).toContainText('510 words');
});

test('works without Wi-Fi and sends everything later', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Floss');
  await app.takePuck();
  await app.button('Cut the Wi-Fi').click();
  await app.tap();
  await page.waitForTimeout(6000);
  await expect(app.row('Floss')).toContainText('Open today');
  await app.button('Restore the Wi-Fi').click();
  await expect(app.row('Floss')).toContainText('Done today', { timeout: 9000 });
});

test('a countdown stops when the puck is moved, too short is an attempt', async ({ app, page }) => {
  await app.newHabit('Dead hang', ['Body', 'Strength'], 'Time');
  await page.getByText('Stop when the puck is moved').click();
  await app.step('Target');
  await app.choose('Do it regularly');
  await app.choose('A fixed time');
  await page.getByRole('combobox', { name: 'Unit' }).selectOption('s');
  await page.getByRole('spinbutton', { name: 'How much' }).fill('60');
  await page.getByText('Advanced').click();
  await page.getByText('Include attempts in the habit level').click();
  await app.button('Save habit').click();
  await expect(app.row('Dead hang')).toBeVisible();
  await page.waitForTimeout(500);
  await app.tap();
  await app.tap(...GO);
  await page.waitForTimeout(6000);
  await app.button('Move the puck').click();
  await page.waitForTimeout(6000);
  await expect(app.row('Dead hang')).toContainText('Open today');
  await app.row('Dead hang').locator('.row').click();
  await expect(page.locator('.look-back')).toContainText('Not quite on1 day');
  await expect(page.locator('.level')).toContainText('% with attempts');
  await app.button('Log').click();
  await expect(page.locator('.missed')).toContainText(/\d+ s, an attempt/);
});

test('reminds at its time, and vibrates if asked to', async ({ app, page }) => {
  const now = new Date(Date.now() - 60_000);
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  await app.addFromLibrary('Body', 'Lights out on time');
  await app.editHabit('Lights out');
  await app.step('Remind');
  await page.getByLabel('Time 1').fill(time);
  await page.getByText('And by vibrating').click();
  await app.saveHabit();
  await expect(page.getByText('Desk has a reminder for you')).toBeAttached({ timeout: 9000 });
  await app.takePuck();
  await expect(page.locator('.sim .puck')).toHaveClass(/buzz/);
  await expect(app.button('Use Desk'), 'somebody is looking now').not.toHaveClass(/calls/);
  await app.tap(0.38, 0.76); // the button of the reminder finishes it right away
  await expect(app.row('Lights out')).toContainText('Done today', { timeout: 9000 });
});

test('without an answer for seven seconds the puck takes it as a yes', async ({ app, page }) => {
  await app.addFromLibrary('Emotion', 'Breathe deeply');
  await app.takePuck();
  await app.button('Fast-forward').click();
  await page.waitForTimeout(500);
  await app.tap();
  await page.waitForTimeout(1000);
  await app.tap(...GO);
  await expect(app.row('Breathe deeply')).toContainText('1 of 3 today', { timeout: 25_000 });
});
