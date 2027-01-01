import { expect, test } from './fixtures.ts';

test.beforeEach(async ({ app }) => app.addPuck('Desk'));

test('track, target, remind', async ({ app, page }) => {
  await app.button(/^New habit/).click();
  await expect(page.getByRole('radiogroup', { name: 'What exactly?' }), 'only after the domain').toHaveCount(0);
  await app.choose('Emotion');
  await expect(page.getByRole('radiogroup', { name: 'What exactly?' }).getByRole('radio')).toHaveCount(4);
  await app.choose('Mindfulness');
  await app.rename('Breathe');
  await app.choose('Time');
  await app.button('Next: Target').click();
  await app.choose('Do it regularly');
  await app.choose('Several times a day');
  await page.getByRole('spinbutton', { name: 'How often' }).fill('2');
  await expect(page.getByText('And by beeping'), 'you stop a stopwatch yourself').toHaveCount(0);
  await app.choose('A fixed time');
  await expect(page.getByRole('heading', { name: 'When the time is up' })).toBeVisible();
  await app.choose('Always after');
  await page.getByRole('combobox', { name: /Always after/ }).fill('lunch');
  await app.button('Next: Remind').click();
  await app.choose('Yes');
  await app.button('Another time').click();
  await page.getByRole('textbox', { name: /What should it say/ }).fill('Take a deep breath');
  await page.getByText('And by vibrating').click();
  await app.button('Save habit').click();

  const row = app.row('Breathe');
  await expect(row).toContainText('Emotion, Mindfulness');
  await expect(row).toContainText('2 times a day');
  await expect(row).toContainText('10 min, after lunch');
  await expect(row).toContainText('At 18:00 and 20:00');
  await expect(row).toContainText('beep');
  await expect(row).toContainText('0 of 2 today');
});

test('only the first step is needed: without a target every time is counted', async ({ app, page }) => {
  await app.newHabit('Coffee', ['Body', 'Food and drink']);
  await expect(page.getByRole('tab', { name: /Target/ })).toContainText('What is your plan?');
  await expect(page.getByRole('tab', { name: /Remind/ })).toContainText('Should the puck remind you?');
  await app.button('Save habit').click();
  await expect(app.row('Coffee')).toContainText('No target');
  await expect(page.getByText('No daily habits today'), 'nothing is open').toBeVisible();
});

test('all three steps are open at any time', async ({ app, page }) => {
  await app.button(/^New habit/).click();
  await page.getByRole('tab', { name: /Remind/ }).click();
  await app.choose('Yes');
  await page.getByRole('tab', { name: /Remind/ }).press('ArrowLeft');
  await expect(page.getByRole('tab', { name: /Target/ })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'What is your plan?' })).toBeVisible();
  await app.step('Track');
  await expect(page.getByRole('tab', { name: /Remind/ }), 'what was said before stays').toContainText('At 18:00');
});

test('an interval timer: from a template, then changed', async ({ app, page }) => {
  await app.newHabit('Deep work', ['Mind', 'Focus'], 'Intervals');
  await expect(page.getByText('Takes 70 min in all.')).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Length of step 1' }).fill('25');
  await page.getByRole('spinbutton', { name: 'Rounds' }).fill('4');
  await app.button('Add a step').click();
  await app.button('Remove step 3').click();
  await page.getByRole('textbox', { name: 'Name of step 1' }).fill('Write');
  await expect(page.getByText('Takes 115 min in all.')).toBeVisible();
  await app.button('Save habit').click();
  await expect(app.row('Deep work')).toContainText('4 rounds of 25 + 5 min');
  await app.editHabit('Deep work');
  await expect(page.getByRole('textbox', { name: 'Name of step 1' })).toHaveValue('Write');
  await app.button(/^Box breathing/).click();
  await expect(page.getByRole('combobox', { name: 'Step 1', exact: true })).toHaveValue('in');
});

test('the name is the headline, and it can be changed from every tab', async ({ app, page }) => {
  await app.button(/^New habit/).click();
  await expect(app.nameField, 'the first thing to fill in').toBeFocused();
  await expect(app.nameField).toHaveAttribute('placeholder', 'New habit');
  await app.choose('Body');
  await page.locator('.option', { hasText: 'Anything else for the body' }).click();
  await app.step('Remind');
  await app.button('Save habit').click();
  await expect(page.getByRole('alert'), 'saving says what is missing').toHaveText('Give it a name at the top, 1 to 40 characters.');
  await expect(app.nameField).toBeFocused();
  await page.keyboard.type('Cold shower');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await app.button('Save habit').click();
  await expect(app.note).toHaveText('“Cold shower” saved');
  await expect(page.locator('.form'), 'the form is done').toHaveCount(0);
  await app.editHabit('Cold shower');
  await app.step('Target');
  await app.rename('Warm shower');
  await app.saveHabit();
  await expect(app.row('Warm shower')).toContainText('Body');
});

test('without an area there is no habit, and the form goes where it is missing', async ({ app, page }) => {
  await app.button(/^New habit/).click();
  await app.rename('Something');
  await app.step('Target');
  await app.button('Save habit').click();
  await expect(page.getByRole('alert')).toContainText('Choose an area');
  await expect(page.getByRole('tab', { name: /Track/ })).toHaveAttribute('aria-selected', 'true');
});

test('not too often: a limit instead of a goal', async ({ app, page }) => {
  await app.newHabit('Alcohol', ['Body', 'Food and drink']);
  await app.step('Target');
  await app.choose('Not too often');
  await page.getByRole('spinbutton', { name: 'How often may it happen?' }).fill('2');
  await page.getByRole('combobox', { name: 'In which period?' }).selectOption('month');
  await app.button('Save habit').click();
  await expect(app.row('Alcohol')).toContainText('At most 2 times a month');
  await expect(app.row('Alcohol')).toContainText('Not so far');
  await expect(page.getByText('No daily habits today'), 'it is not something to do').toBeVisible();
  await app.editHabit('Alcohol');
  await app.choose('Count');
  await app.step('Target');
  await expect(page.getByRole('radio', { name: /^Not too often/ }), 'there is no limit to a number').toBeDisabled();
});

test('counting: any unit will do', async ({ app, page }) => {
  await app.addFromLibrary('Body', 'Push-ups');
  await app.editHabit('Push-ups');
  await page.getByRole('combobox', { name: /What do you count/ }).fill('words');
  await app.step('Target');
  await page.getByRole('spinbutton', { name: 'How much' }).fill('1000');
  await app.saveHabit();
  await expect(app.row('Push-ups')).toContainText('Count words');
  await expect(app.row('Push-ups')).toContainText('1000 words');
});

test('what was saved is shown again when editing', async ({ app, page }) => {
  await app.addFromLibrary('Practical', 'Water the plants');
  await app.editHabit('Water the plants');
  await expect(page.getByRole('radio', { name: /Household/ })).toBeChecked();
  await app.step('Target');
  await expect(page.getByRole('radio', { name: 'Every few days' })).toBeChecked();
  await page.getByRole('spinbutton', { name: 'Every few days' }).fill('5');
  await app.saveHabit();
  await expect(app.row('Water the plants')).toContainText('Every 5 days');
});

test('chosen things carry a check mark, not only a colour', async ({ app, page }) => {
  await app.button(/^New habit/).click();
  await app.choose('Body');
  const body = page.locator('.option', { hasText: /^Body/ });
  await expect(body.locator('.chosen')).toBeVisible();
  await expect(page.locator('.option', { hasText: 'Mind' }).first().locator('.chosen')).toBeHidden();
  await app.button('Cancel').click();
  await app.addFromLibrary('Body', 'Floss');
  await expect(app.row('Floss').locator('.status')).toHaveText('Open today');
});

test('the server’s objections are shown in words', async ({ app, page }) => {
  await app.newHabit('Never', ['Other']);
  await app.step('Target');
  await app.choose('Do it regularly');
  await app.choose('On certain days');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) await app.button(day).click();
  await app.step('Remind');
  await app.button('Save habit').click();
  await expect(page.getByRole('alert')).toHaveText('Choose at least one weekday.');
  await expect(page.getByRole('alert')).toBeInViewport();
  await expect(page.getByRole('tab', { name: /Target/ }), 'that is where the weekdays are').toHaveAttribute('aria-selected', 'true');
});

test('export and import', async ({ app, page }, info) => {
  await app.addFromLibrary('Mind', 'Read');
  await app.button('More for Read').or(page.getByLabel('More for Read')).first().click();
  const [file] = await Promise.all([page.waitForEvent('download'), app.button('Export').click()]);
  expect(file.suggestedFilename()).toBe('habitpuck-read.json');
  const path = info.outputPath('read.json');
  await file.saveAs(path);
  await page.locator('input[type=file]').setInputFiles(path);
  await expect(app.note).toHaveText('1 habit added');
  await expect(app.row('Read')).toHaveCount(2);
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nonsense') });
  await expect(page.getByRole('alert')).toHaveText('This is not a file with habits from HabitPuck.');
});

test('the whole setup as a file, out and in', async ({ app, page }, info) => {
  await app.addFromLibrary('Mind', 'Read');
  await app.button('Settings').click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export everything' }).click()]);
  const path = info.outputPath('setup.json');
  await file.saveAs(path);
  await app.button('My puck').click();
  await app.button('More for Read').or(page.getByLabel('More for Read')).first().click();
  await app.button('Archive').click();
  await app.addFromLibrary('Body', 'Floss');
  await page.locator('input[type=file]').setInputFiles(path);
  await expect(page.getByRole('alert'), 'the wrong door').toContainText('Import it under “Settings”');
  await app.button('Settings').click();
  await page.getByLabel('Import a setup').setInputFiles(path);
  await expect(app.note).toHaveText('Setup imported');
  await app.button('My puck').click();
  await expect(app.row('Read')).toBeVisible();
  await expect(app.row('Floss'), 'was not in the file').toHaveCount(0);
  await expect(page.locator('.faded'), 'but nothing is lost').toContainText('Floss');
});
