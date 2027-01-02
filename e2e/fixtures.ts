// Starts the real server with an empty database for every test, and knows how to use a puck.
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

const SERVER = join(import.meta.dirname, '../web/server/main.ts');

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((ready) => probe.listen(0, ready));
  const address = probe.address();
  await new Promise((closed) => probe.close(closed));
  return typeof address === 'object' && address ? address.port : 0;
}

/** The web app with the virtual puck that is in use. */
export class App {
  page: Page;
  constructor(page: Page) {
    this.page = page;
  }
  get front(): Locator {
    return this.page.locator('.sim:not([hidden]) canvas');
  }
  row(habit: string): Locator {
    return this.page.locator('.habits li', { hasText: habit });
  }
  button(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name, exact: typeof name === 'string' });
  }
  /** One of several, by the first words of its label. */
  async choose(label: string) {
    await this.page.locator('.option', { hasText: new RegExp(`^${label}`) }).click();
  }
  /** What the web app says after something has worked. */
  get note(): Locator {
    return this.page.locator('.note[role=status]');
  }
  /** The name in the headline of the form. */
  get nameField(): Locator {
    return this.page.getByRole('textbox', { name: 'Name', exact: true });
  }
  /** Clicks the large name, if it is not a field yet, and types another one. */
  async rename(name: string) {
    if (!(await this.nameField.count())) await this.page.locator('button.name').click();
    await this.nameField.fill(name);
  }
  /** From the list to the page of a habit, and on to its settings. */
  async editHabit(habit: string) {
    await this.row(habit).locator('.row').click();
    await this.button('Update habit settings').click();
  }
  /** Saves what editHabit() has opened, and goes on to the list. */
  async saveHabit() {
    await this.button('Save habit').click();
    await expect(this.page.locator('.calendar')).toBeVisible();
    await this.button('My puck').click();
  }
  /** Slides a virtual puck in from the edge, if it is not there yet. */
  async takePuck(name?: string) {
    const handle = name ? this.button(`Use ${name}`) : this.page.locator('.handles button').first();
    if ((await handle.getAttribute('aria-expanded')) === 'true') return;
    await handle.click();
    await expect(this.front).toBeVisible();
    await this.page.waitForTimeout(600);
  }
  /** One of the three steps of the form: Track, Target or Remind. */
  async step(name: string) {
    await this.page.getByRole('tab', { name: new RegExp(name) }).click();
  }

  async addPuck(name: string) {
    await this.button(/^Start (another )?virtual puck$/).click();
    await this.rename(name);
    await this.button('Add this puck').click();
    await expect(this.page.getByRole('heading', { level: 1, name })).toBeVisible();
    // It greets before it shows anything else.
    await this.page.waitForTimeout(3000);
  }
  /** Opens the form and answers the only step that is needed. `how` is one of Tick off, Count, Time, Intervals or On movement. */
  async newHabit(name: string, kinds: string[], how = 'Tick off') {
    await this.button(/^New habit/).click();
    await this.rename(name);
    for (const kind of kinds) await this.choose(kind);
    await this.choose(how);
  }
  async addFromLibrary(domain: string, ...habits: string[]) {
    await this.button(/^Pick from the library/).click();
    await this.choose(domain);
    for (const habit of habits) await this.button(new RegExp(`^${habit}`)).click();
    await this.button(/^Add \d+ habits?$/).click();
    await expect(this.row(habits[0])).toBeVisible();
  }

  /** A finger on the display. The firmware looks at it once per frame, so it has to stay a moment. */
  async tap(x = 0.5, y = 0.5) {
    if (!(await this.front.count())) await this.takePuck();
    const box = await this.front.boundingBox();
    if (!box) throw new Error('no puck');
    await this.page.mouse.move(box.x + box.width * x, box.y + box.height * y);
    await this.page.mouse.down();
    await this.page.waitForTimeout(100);
    await this.page.mouse.up();
    await this.page.waitForTimeout(500);
  }
  /** Back, or calling off what is running. */
  async swipeDown() {
    const box = await this.front.boundingBox();
    if (!box) throw new Error('no puck');
    const x = box.x + box.width / 2;
    await this.page.mouse.move(x, box.y + box.height * 0.3);
    await this.page.mouse.down();
    await this.page.mouse.move(x, box.y + box.height * 0.65, { steps: 8 });
    await this.page.waitForTimeout(60);
    await this.page.mouse.up();
    await this.page.waitForTimeout(500);
  }
}

/** Where the n-th of `of` habits is on the display, counted from twelve o'clock. For three or more. */
export function segment(n: number, of: number): [number, number] {
  const angle = ((n - 0.5) / of) * 2 * Math.PI - Math.PI / 2;
  return [0.5 + Math.cos(angle) * 0.32, 0.5 + Math.sin(angle) * 0.32];
}
/** The large button in the middle of "Ready?", and the two answers to "Did you finish?". */
export const GO = [0.5, 0.62] as const;
export const YES = [0.65, 0.63] as const;
export const NO = [0.35, 0.63] as const;

export const test = base.extend<{ settings: Record<string, string> | null; server: string; app: App }>({
  /** What is in habitpuck.ini. Without it, the web app starts with the first setup. */
  settings: [{ HP_MODE: 'development' }, { option: true }],
  server: async ({ settings }, use) => {
    const data = mkdtempSync(join(tmpdir(), 'habitpuck-e2e-'));
    const port = await freePort();
    const env = { ...process.env, HP_DATA_DIR: data, HP_PORT: String(port) };
    const lines = Object.entries(settings ?? {}).map((x) => x.join('='));
    if (settings) writeFileSync(join(data, 'habitpuck.ini'), lines.join('\n'));
    const server: ChildProcess = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SERVER], {
      env,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((ready) => server.stdout?.once('data', ready));
    await use(`http://localhost:${port}`);
    server.kill();
    rmSync(data, { recursive: true, force: true });
  },
  app: async ({ page, server }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server);
    await use(new App(page));
    expect(errors, 'errors in the browser').toEqual([]);
  },
});
export { expect };
