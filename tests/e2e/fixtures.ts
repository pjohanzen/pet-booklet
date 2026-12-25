import { expect, test as base, type Download, type Locator, type Page } from '@playwright/test';

export { expect };

// Printed by Playwright itself when a spec runs with service workers blocked.
const BLOCKED_WORKER = /^console warning: Service Worker registration blocked by Playwright$/;

/** Fails a test on anything the page complains about. */
export const test = base.extend<{ allowedErrors: RegExp[]; watchPage: void }>({
  allowedErrors: [[], { option: true }],
  watchPage: [
    async ({ context, allowedErrors }, use) => {
      const problems: string[] = [];
      context.on('console', (message) => {
        const type = message.type();
        // Every console warning counts, React's included.
        if (type === 'error' || type === 'warning') problems.push(`console ${type}: ${message.text()}`);
      });
      context.on('weberror', (error) => problems.push(`page error: ${error.error().message}`));
      context.on('response', (response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });
      await use();
      const unexpected = problems.filter(
        (problem) => ![BLOCKED_WORKER, ...allowedErrors].some((ok) => ok.test(problem))
      );
      expect(unexpected, 'console errors, warnings, page errors and failed requests').toEqual([]);
    },
    { auto: true },
  ],
});

export const STORES = ['pets', 'vaccines', 'medications', 'dose_logs', 'weight_logs', 'settings'] as const;
type Row = Record<string, unknown>;
export type Dump = Record<(typeof STORES)[number], Row[]>;

/** Every record in the database, sorted by id. */
export function dumpDb(page: Page): Promise<Dump> {
  return page.evaluate(async (stores) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('pet_booklet_db');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const result: Record<string, Record<string, unknown>[]> = {};
    for (const store of stores) {
      const rows = await new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const request = db.transaction(store).objectStore(store).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      result[store] = rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    }
    db.close();
    return result;
  }, STORES) as Promise<Dump>;
}

export const perchMascot = (page: Page) => page.locator('.mascot-perch-zone [data-mascot-state]');
export const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name, exact: true });
export const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
export const petTab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name });
export const section = (page: Page, name: string) =>
  button(page.getByRole('navigation', { name: 'Booklet sections', exact: true }), name);
export const petSection = (page: Page, name: string) =>
  page.locator('section.pet-section').filter({ has: page.getByRole('heading', { name, exact: true }) });

/** An image that is on screen, has a size and has loaded. */
export async function expectImage(image: Locator) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

export async function expectBox(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);
}

export async function pngFile(page: Page, width = 1200, height = 800) {
  const base64 = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#c86d3b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1a1918';
      ctx.fillRect(w / 4, h / 4, w / 2, h / 2);
      return canvas.toDataURL('image/png').split(',')[1];
    },
    [width, height]
  );
  return { name: 'pet.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

export interface PetOptions {
  species?: 'Cat' | 'Dog' | 'Other';
  companion?: boolean;
  photo?: boolean;
  allergies?: string;
}

/** Fills the open "Add pet" drawer and saves it. */
export async function fillPet(page: Page, name: string, options: PetOptions = {}) {
  const drawer = dialog(page, 'Add pet');
  await drawer.getByLabel('Pet name *').fill(name);
  if (options.species) await button(drawer.getByRole('group', { name: 'Species' }), options.species).click();
  if (options.allergies) await drawer.getByLabel('Allergies').fill(options.allergies);
  if (options.photo) {
    await drawer.locator('input[type="file"]').setInputFiles(await pngFile(page));
    await expect(drawer.getByRole('img', { name: 'Pet preview' })).toBeVisible();
  }
  if (options.companion) await button(drawer, 'Custom Companion').click();
  await button(drawer, 'Save pet').click();
  await expect(drawer).toBeHidden();
  await expect(petTab(page, name)).toBeVisible();
}

export async function addFirstPet(page: Page, name: string, options: PetOptions = {}) {
  await page.goto('/');
  await button(page, 'Register First Pet').click();
  await fillPet(page, name, options);
}

export async function addPet(page: Page, name: string, options: PetOptions = {}) {
  await page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name: 'Add pet', exact: true }).click();
  await fillPet(page, name, options);
}

/** Opens the quick-add drawer from the header. */
export async function openLog(page: Page, tab: 'Med' | 'Vaccine' | 'Weight') {
  await button(page, 'Log').click();
  const drawer = dialog(page, 'Quick-Add Clipboard');
  await button(drawer.getByRole('group', { name: 'What to add' }), tab).click();
  return drawer;
}

export async function addDueVaccine(page: Page, name: string, due: string) {
  const drawer = await openLog(page, 'Vaccine');
  await button(drawer, 'Due / Past-Due Booster').click();
  await drawer.getByLabel('Vaccine Name *').fill(name);
  await drawer.getByLabel('Due Date').fill(due);
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();
}

export async function addGivenVaccine(page: Page, name: string, given: string, due: string) {
  const drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill(name);
  await drawer.getByLabel('Date Given').fill(given);
  await drawer.getByLabel('Next Due Date').fill(due);
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();
}

export async function addMed(page: Page, name: string, start?: string, end?: string) {
  const drawer = await openLog(page, 'Med');
  await drawer.getByLabel('Name *', { exact: true }).fill(name);
  if (start) await drawer.getByLabel('Start Date').fill(start);
  if (end) await drawer.getByLabel('End Date (Optional)').fill(end);
  await button(drawer, 'Save Medication').click();
  await expect(drawer).toBeHidden();
}

export async function downloadText(download: Download): Promise<string> {
  const chunks: unknown[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}
