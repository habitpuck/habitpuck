import { expect, test } from './fixtures.ts';

test('the first puck: says hello with a code, shows what it can do, then offers two ways to a habit', async ({ app, page }) => {
  await expect(page.getByRole('heading', { name: 'Set up your first puck' })).toBeVisible();
  await expect(app.button('Connect puck')).toBeDisabled();
  await expect(page.getByLabel('Board').locator('option')).toHaveText([
    'M5Stack StopWatch',
    'Waveshare LCD 1.85B',
    'Elecrow CrowPanel 1.46',
    'Waveshare AMOLED 1.75',
  ]);
  await app.button('Start virtual puck').click();
  await expect(page.getByText(/Its display shows \d{4}/)).toBeVisible();
  await expect(page.locator('.found .abilities li').first()).toHaveText('Sound');
  await app.rename('Desk');
  await app.button('Add this puck').click();

  await expect(page.getByRole('heading', { name: 'Desk' })).toBeVisible();
  await expect(app.button(/^New habit/)).toBeVisible();
  await expect(app.button(/^Pick from the library/)).toBeVisible();
  await expect(page.locator('.pick'), 'no habits before anybody asks for them').toHaveCount(0);

  await page.reload();
  await page.waitForTimeout(2500);
  await expect(page.locator('main'), 'still known after a restart of the puck').toContainText('battery 82%');
});

test('several virtual pucks live side by side, each with its own habits', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.addFromLibrary('Body', 'Drink water');
  for (const name of ['Kitchen', 'Bathroom']) {
    await app.button('Add another puck').click();
    await app.addPuck(name);
  }
  await expect(page.locator('.sim')).toHaveCount(3);
  await expect(app.row('Drink water'), 'was meant for every puck').toBeVisible();

  await app.addFromLibrary('Body', 'Floss');
  await page.getByRole('group', { name: 'Pucks' }).getByRole('button', { name: 'Kitchen' }).click();
  await expect(app.row('Drink water')).toBeVisible();
  await expect(app.row('Floss')).toHaveCount(0);

  await app.takePuck('Bathroom');
  await expect(page.locator('aside .puck-name:visible')).toHaveText('Bathroom');
  await expect(page.getByRole('heading', { level: 1, name: 'Kitchen' }), 'the page stays where it is').toBeVisible();
  await page.reload();
  await expect(page.locator('.sim')).toHaveCount(3);
});

test('a virtual puck stays at the edge until somebody wants to use it', async ({ app, page }) => {
  await app.button('Start virtual puck').click();
  await expect(app.front, 'its code has to be seen').toBeVisible();
  await app.rename('Desk');
  await app.button('Add this puck').click();
  await expect(app.front).toHaveCount(0);
  const handle = app.button('Use Desk');
  await handle.click();
  await expect(app.front).toBeVisible();
  await expect(app.button(/^New habit/), 'the page makes room').toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(app.front).toHaveCount(0);
  await handle.click();
  await app.button('Put the puck away').click();
  await expect(app.front).toHaveCount(0);
});

test('removing a puck keeps its habits, another one can take them', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.button('Add another puck').click();
  await app.addPuck('Kitchen');
  await app.addFromLibrary('Practical', 'Plan the day');
  await page.getByText('About this puck').click();
  await app.button('Remove puck').click();
  await expect(page.getByText('Your habits and the log stay.')).toBeVisible();
  await page.locator('.manage button.primary').click();
  await expect(page.locator('.sim')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Not on any puck' })).toBeVisible();
  await app.button('Put on Desk').click();
  await expect(app.row('Plan the day')).toBeVisible();
});

test('changing one’s mind leaves no puck behind', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.button('Add another puck').click();
  await app.button('Start another virtual puck').click();
  await expect(page.locator('.sim')).toHaveCount(2);
  await app.button('Cancel').click();
  await expect(page.locator('.sim')).toHaveCount(1);
});

test('a new device takes the place of a puck, with all its habits', async ({ app, page }) => {
  await app.addPuck('Desk');
  await app.button('Add another puck').click();
  await app.addPuck('Kitchen');
  await app.addFromLibrary('Practical', 'Plan the day');
  await app.button('Add another puck').click();
  await app.button('Start another virtual puck').click();
  await page.getByRole('combobox', { name: 'Which puck is this?' }).selectOption('It takes the place of Kitchen');
  await expect(app.page.locator('button.name')).toContainText('Kitchen');
  await app.button('Add this puck').click();
  await expect(app.row('Plan the day')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pucks' }).getByRole('button')).toHaveText(['Desk', 'Kitchen']);
});

test('a removed puck that still has something to hand in waits to be added again', async ({ app, page, server }) => {
  await app.addPuck('Desk');
  await app.addFromLibrary('Body', 'Floss');
  await page.waitForTimeout(500);
  await app.takePuck();
  await app.button('Cut the Wi-Fi').click();
  await app.tap();
  await page.waitForTimeout(500);
  const { pucks } = await (await page.request.get(`${server}/api/state`)).json();
  await page.request.delete(`${server}/api/pucks/${pucks[0].id}`);
  await page.reload();
  await expect(page.getByText('still has 1 habiton to hand in')).toBeVisible();
  await app.button('Add this puck').click();
  await expect(app.row('Floss')).toContainText('Done today', { timeout: 15_000 });
});

test('another browser can look after the habits of a virtual puck, but does not show it', async ({ app, server, browser }) => {
  await app.addPuck('Desk');
  const other = await (await browser.newContext()).newPage();
  await other.goto(server);
  await expect(other.getByText('This virtual puck lives in another browser')).toBeVisible();
  await expect(other.locator('.sim')).toHaveCount(0);
});

test.describe('without development mode', () => {
  test.use({ settings: { HP_MODE: 'production' } });
  test('the virtual puck works, the controls for testing are gone', async ({ app, page }) => {
    await app.addPuck('Desk');
    await app.takePuck();
    await expect(app.front).toBeVisible();
    await expect(page.locator('.bench')).toHaveCount(0);
  });
});
