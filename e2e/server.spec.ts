// What the settings of the server change in the browser.
import { expect, test } from './fixtures.ts';

test('development says that nothing stays', async ({ page, server }) => {
  await page.goto(server);
  await expect(page.getByText('Everything here is deleted at the next start')).toBeVisible();
});

test.describe('demo', () => {
  test.use({ settings: { HP_MODE: 'demo', HP_URL: 'https://habitpuck.example.org' } });
  test('the test puck is ready in the first browser, with the habits of the year', async ({ app, page, server, browser }) => {
    await expect(page.getByText('Demo with made-up data for 2026')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Test puck' })).toBeVisible();
    await expect(page.locator('.habits li')).toHaveCount(5);
    await app.takePuck('Test puck');
    await expect(page.locator('main'), 'it has talked to the server').toContainText('just now');
    await expect(page.getByText('lives in another browser')).toHaveCount(0);

    await app.button('Settings').click();
    await expect(page.getByLabel('Address for your pucks')).toHaveValue('https://habitpuck.example.org');
    await expect(page.getByLabel('Virtual pucks')).toBeDisabled();

    await page.reload();
    await app.takePuck('Test puck');
    const other = await (await browser.newContext()).newPage();
    await other.goto(server);
    await expect(other.getByText('This virtual puck lives in another browser')).toBeVisible();
  });
});

test.describe('only real pucks', () => {
  test.use({ settings: { HP_VIRTUAL_PUCKS: 'false' } });
  test('the virtual one is not offered', async ({ app, page }) => {
    await expect(app.button('Connect puck')).toBeVisible();
    await expect(app.button('Start virtual puck')).toHaveCount(0);
    await expect(page.getByText('deleted at the next start')).toHaveCount(0);
  });
});

test.describe('the first visit', () => {
  test.use({ settings: null });
  test('asks for the settings, with the address filled in, and then for the first puck', async ({ app, page, server }) => {
    const address = page.getByLabel('Address for your pucks');
    await expect(page.getByRole('heading', { name: 'Set up HabitPuck' })).toBeVisible();
    await expect(address).toHaveValue(server);
    await expect(page.getByText('Only this computer can use this address')).toBeVisible();
    await expect(page.getByLabel('Port'), 'set by the environment').toBeDisabled();

    await address.fill('some where');
    await app.button('Save and continue').click();
    await expect(page.getByRole('alert')).toContainText('This does not look like an address');
    await address.fill('nas:8080');
    await address.blur();
    await expect(address, 'completes what was left out').toHaveValue('http://nas:8080');
    await address.fill('192.168.178.20:8080');
    await expect(page.getByText('Only this computer can use this address')).toHaveCount(0);
    await app.button('Save and continue').click();
    await expect(page.getByRole('heading', { name: 'Set up your first puck' })).toBeVisible();
    await app.addPuck('Desk');

    // To the demo and back, without a restart. The puck is still here.
    await app.button('Settings').click();
    await expect(address).toHaveValue('http://192.168.178.20:8080');
    await page.getByLabel('What is this HabitPuck for?').selectOption('demo');
    await app.button('Save settings').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Test puck' })).toBeVisible();
    await app.button('Settings').click();
    await page.getByLabel('What is this HabitPuck for?').selectOption('production');
    await app.button('Save settings').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Desk' })).toBeVisible();
    await expect(page.getByText('lives in another browser')).toHaveCount(0);
  });
});
