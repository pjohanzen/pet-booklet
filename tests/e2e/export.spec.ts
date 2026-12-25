import {
  addDueVaccine, addFirstPet, addGivenVaccine, addMed, addPet, button, dialog, downloadText,
  dumpDb, expect, openLog, petTab, STORES, test, type Dump,
} from './fixtures';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00+08:00'));
});

async function seedBooklet(page: Page) {
  await addFirstPet(page, 'Miso', { photo: true, companion: true, allergies: 'Chicken, Penicillin' });
  await addMed(page, 'Activemed');
  await addMed(page, 'Endedmed', '2026-05-01', '2026-05-10');
  await addGivenVaccine(page, 'Anti-Rabies', '2026-01-10', '2027-01-10');
  const drawer = await openLog(page, 'Weight');
  await drawer.getByLabel('Weight (kg) *').fill('4.2');
  await button(drawer, 'Log Weight').click();
  await expect(drawer).toBeHidden();
  await addPet(page, 'Biscuit', { species: 'Dog' });
}

test('9: the vet sheet for all pets and for one, on screen, in print and as PDF', async ({ page }) => {
  await seedBooklet(page);
  await button(page, 'Vet Sheet').click();
  const sheet = dialog(page, 'Vet and sitter summary');
  const pages = sheet.locator('.vet-summary-page');
  await expect(pages).toHaveCount(2);

  const toolbar = sheet.getByRole('group', { name: 'Pets on the sheet' });
  await button(toolbar, 'Miso').click();
  await expect(pages).toHaveCount(1);
  await expect(pages).toContainText('Chicken');
  await button(toolbar, 'All pets').click();
  await expect(pages).toHaveCount(2);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.booklet-header')).toBeHidden();
  await expect(page.locator('.mascot-perch-zone')).toBeHidden();
  await expect(page.locator('.manila-tabs')).toBeHidden();
  await expect(page.locator('.vet-print-toolbar')).toBeHidden();
  const miso = pages.filter({ has: page.getByRole('heading', { name: 'Miso' }) });
  await expect(miso.getByText('Chicken', { exact: true })).toBeVisible();
  await expect(miso.getByText('Penicillin', { exact: true })).toBeVisible();
  await expect(miso.getByText('Activemed')).toBeVisible();
  await expect(sheet.getByText('Endedmed')).toHaveCount(0);

  const pdf = await page.pdf();
  expect(pdf.length).toBeGreaterThan(1000);
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);

  await page.emulateMedia({ media: 'screen' });
  await button(sheet, 'Close summary').click();
  await petTab(page, 'Biscuit').click();
  await button(page, 'Vet Sheet').click();
  await expect(pages).toHaveCount(1);
  await expect(pages).toContainText('Biscuit');
});

test('10: the calendar export is a well-formed .ics file', async ({ page }) => {
  await addFirstPet(page, 'Miso the Magnificent Ünïcödé Cat of the Eastern Balcony');
  await addMed(page, 'Amoxicillin trihydrate oral suspension, refrigerated; shake well');
  await addGivenVaccine(page, 'Anti-Rabies', '2026-01-10', '2027-01-10');
  await addDueVaccine(page, 'Deworming', '2026-05-01');

  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Add to calendar').first().click()]);
  expect(download.suggestedFilename()).toBe('pet-booklet-schedule.ics');
  const ics = await downloadText(download);
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
  for (const line of ics.split('\r\n')) {
    expect(new TextEncoder().encode(line).length, line).toBeLessThanOrEqual(75);
  }
  const unfolded = ics.replaceAll('\r\n ', '');
  const uids = unfolded.match(/^UID:.+$/gm)!;
  expect(uids).toHaveLength(3);
  expect(new Set(uids).size).toBe(3);
  expect(unfolded.match(/BEGIN:VALARM/g)).toHaveLength(3);
});

test('10b: with nothing to export a message shows and nothing downloads', async ({ page }) => {
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  await addFirstPet(page, 'Miso');
  await button(page, 'Add to calendar').click();
  await expect(page.getByText('Nothing to put in a calendar yet.')).toBeVisible();
  expect(downloads).toEqual([]);
});

// A missing field and a null field mean the same to the app; restoring drops
// some nulls, so both are left out of the comparison.
const comparable = (dump: Dump) => JSON.parse(JSON.stringify(dump, (_, value) => value ?? undefined));

test('11: export, clear everything, and import brings it all back', async ({ page }) => {
  await seedBooklet(page);
  await petTab(page, 'Miso').click();
  await button(page, 'Mark Activemed (8:00 AM) as given').click();
  await expect(page.getByText('GIVEN · 9:00 AM')).toBeVisible();
  await button(page, 'Switch weight unit (currently kg)').click();
  await expect(button(page, 'Switch weight unit (currently lb)')).toBeVisible();
  const before = await dumpDb(page);
  for (const store of STORES) expect(before[store].length, store).toBeGreaterThan(0);

  await button(page, 'Open settings').click();
  const settings = dialog(page, 'Booklet settings');
  const [download] = await Promise.all([page.waitForEvent('download'), button(settings, 'Export backup').click()]);
  expect(download.suggestedFilename()).toBe('pet-booklet-backup-2026-06-15.json');
  const backup = await downloadText(download);

  await button(settings, 'Clear all pets & data').click();
  const confirm = button(settings, 'Permanently Clear All Data');
  const field = settings.getByLabel('Type DELETE to confirm');
  await expect(confirm).toBeDisabled();
  await field.fill('DELET');
  await expect(confirm).toBeDisabled();
  await field.fill('DELETE');
  await confirm.click();
  await expect(settings).toBeHidden();
  await page.reload();
  await expect(button(page, 'Register First Pet')).toBeVisible();
  const cleared = await dumpDb(page);
  for (const store of STORES.filter((s) => s !== 'settings')) expect(cleared[store], store).toEqual([]);

  await button(page, 'Open settings').click();
  const input = settings.locator('input[type="file"]');
  const file = { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(btoaUtf8(backup), 'base64') };

  for (const junk of ['not json at all', '{"hello":"world"}']) {
    await input.setInputFiles({ ...file, buffer: Buffer.from(btoaUtf8(junk), 'base64') });
    await expect(settings.getByRole('alert')).toHaveText("This file isn't a Pet Booklet backup.");
    expect(await dumpDb(page)).toEqual(cleared);
  }

  await input.setInputFiles(file);
  await expect(settings.getByText('Restore this backup?')).toBeVisible();
  await button(settings, 'Cancel').click();
  await expect(settings.getByText('Restore this backup?')).toBeHidden();
  expect(await dumpDb(page)).toEqual(cleared);

  await input.setInputFiles(file);
  await button(settings, 'Restore backup').click();
  await expect(settings).toBeHidden();
  await expect(petTab(page, 'Miso')).toBeVisible();
  await page.reload();
  await expect(petTab(page, 'Miso')).toBeVisible();
  expect(comparable(await dumpDb(page))).toEqual(comparable(before));
});

function btoaUtf8(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));
}
