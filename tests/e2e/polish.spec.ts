import {
  addDueVaccine, addFirstPet, addPet, button, dialog, downloadText, dumpDb, expect, openLog, petSection,
  petTab, pngFile, section, test,
} from './fixtures';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T07:30:00+08:00'));
});

test('P3-4: Undo of a vaccine stamp is still offered after visiting another section', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addDueVaccine(page, 'Anti-Rabies', '2026-06-01');
  await button(page, 'Stamp Anti-Rabies as given').click();
  await expect(page.getByText('GIVEN · 15 JUN 2026')).toBeVisible();

  await section(page, 'Weight').click();
  await expect(page.getByRole('heading', { name: 'Weight Chart — Miso' })).toBeVisible();
  await section(page, 'Today').click();

  const undo = button(page, 'Undo stamp for Anti-Rabies');
  await expect(undo).toBeVisible();
  await undo.click();
  await expect(page.getByText('GIVEN · 15 JUN 2026')).toHaveCount(0);
  await expect(button(page, 'Stamp Anti-Rabies as given')).toBeVisible();
  const { vaccines } = await dumpDb(page);
  expect(vaccines).toHaveLength(1);
  expect(vaccines[0].date_given ?? null).toBeNull();
});

test('Q3-1: an Undo is not offered after restoring a backup taken before the stamp', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addDueVaccine(page, 'Anti-Rabies', '2026-06-01');
  await button(page, 'Open settings').click();
  let settings = dialog(page, 'Booklet settings');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(settings, 'Export backup').click(),
  ]);
  const backup = await downloadText(download);
  await button(settings, 'Close settings').click();
  await expect(settings).toBeHidden();

  await button(page, 'Stamp Anti-Rabies as given').click();
  const undo = button(page, 'Undo stamp for Anti-Rabies');
  await expect(undo).toBeVisible();

  await button(page, 'Open settings').click();
  settings = dialog(page, 'Booklet settings');
  await settings.locator('input[type="file"]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(btoaUtf8(backup), 'base64'),
  });
  await expect(settings.getByText('Restore this backup?')).toBeVisible();
  await button(settings, 'Replace my booklet').click();
  await expect(settings).toBeHidden();

  await expect(button(page, 'Stamp Anti-Rabies as given')).toBeVisible();
  await expect(undo).toHaveCount(0);
  const { vaccines } = await dumpDb(page);
  expect(vaccines).toHaveLength(1);
  expect(vaccines[0].date_given ?? null).toBeNull();
});

test('Q3-3: in All Pets an Undo is shown only in the section of the pet that was stamped', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });
  const miso = petSection(page, 'Miso');
  const biscuit = petSection(page, 'Biscuit');

  await button(miso, 'Add Vaccine for Miso').click();
  const drawer = dialog(page, 'Quick-Add Clipboard');
  await button(drawer, 'Due / Past-Due Booster').click();
  await drawer.getByLabel('Vaccine Name *').fill('Anti-Rabies');
  await drawer.getByLabel('Due Date').fill('2026-06-01');
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();

  await button(miso, 'Stamp Anti-Rabies as given').click();
  const undo = page.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true });
  await expect(undo).toHaveCount(1);
  await expect(button(miso, 'Undo stamp for Anti-Rabies')).toBeVisible();
  await expect(button(biscuit, 'Undo stamp for Anti-Rabies')).toHaveCount(0);
});

test('Q4-4: single-pet Today and Vaccine Booklet show only the Undo of the pet in view', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });

  await petTab(page, 'Miso').click();
  await addDueVaccine(page, 'Anti-Rabies', '2026-06-01');
  await addDueVaccine(page, 'Deworming', '2026-06-02');
  await button(page, 'Stamp Anti-Rabies as given').click();
  const undo = button(page, 'Undo stamp for Anti-Rabies');
  const todayStrip = page.locator('.today-strip');
  await expect(todayStrip.getByText('GIVEN · 15 JUN 2026')).toBeVisible();
  await expect(todayStrip.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true })).toBeVisible();

  await petTab(page, 'Biscuit').click();
  await addDueVaccine(page, 'FVRCP', '2026-06-10');
  await expect(todayStrip).toBeVisible();
  await expect(todayStrip.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true })).toHaveCount(0);
  await expect(undo).toHaveCount(0);

  await section(page, 'Vaccines').click();
  const booklet = page.locator('.vaccine-booklet');
  await expect(booklet.locator('.vaccine-card').filter({ hasText: 'FVRCP' })).toBeVisible();
  await expect(booklet.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true })).toHaveCount(0);

  await petTab(page, 'Miso').click();
  await expect(booklet.locator('.vaccine-card').filter({ hasText: 'Deworming' })).toBeVisible();
  await expect(booklet.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true })).toBeVisible();

  await section(page, 'Today').click();
  await expect(todayStrip.getByRole('button', { name: 'Undo stamp for Anti-Rabies', exact: true })).toBeVisible();
});

test('P3-8: at 390px the first Dose History row shows its Status without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addFirstPet(page, 'Miso');
  const drawer = await openLog(page, 'Med');
  await drawer.getByLabel('Name *', { exact: true }).fill('Amox');
  await button(drawer, 'Save Medication').click();
  await expect(drawer).toBeHidden();
  await button(page, 'Mark Amox (8:00 AM) as given').click();
  await expect(page.getByText('GIVEN · 7:30 AM')).toBeVisible();

  await section(page, 'Meds').click();
  const row = page.locator('.meds-ledger-table tbody tr').first();
  const status = row.locator('.dose-stamp');
  await expect(status).toHaveText('GIVEN');
  await status.scrollIntoViewIfNeeded();
  await expect(status).toBeVisible();
  const box = (await status.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);

  const cells = row.locator('td');
  await expect(cells).toHaveCount(5);
  for (let i = 0; i < 5; i += 1) {
    const cell = await cells.nth(i).boundingBox();
    expect(cell!.x, `cell ${i + 1}`).toBeGreaterThanOrEqual(0);
    expect(cell!.x + cell!.width, `cell ${i + 1}`).toBeLessThanOrEqual(390);
  }
  const sideways = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollX: window.scrollX,
  }));
  expect(sideways.scrollWidth).toBeLessThanOrEqual(sideways.clientWidth);
  expect(sideways.scrollX).toBe(0);
});

test('P3-11: owner-facing wording for weight, medications, the vet sheet and the mascot', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.goto('/');
  await button(page, 'Register First Pet').click();
  const petDrawer = dialog(page, 'Add pet');
  await petDrawer.getByLabel('Pet name *').fill('Miso');
  await expect(petDrawer.getByText('Spayed / neutered')).toBeVisible();
  await petDrawer.locator('input[type="file"]').setInputFiles(await pngFile(page));
  await expect(petDrawer.getByRole('img', { name: 'Pet preview' })).toBeVisible();
  await button(petDrawer, 'Custom Companion').click();
  await expect(petDrawer.getByText('Body shape')).toBeVisible();
  await expect(petDrawer.getByText('Archetype')).toHaveCount(0);
  await expect(button(petDrawer, 'Match photo again')).toBeVisible();
  await expect(button(petDrawer, 'Re-sample')).toHaveCount(0);
  await button(petDrawer, 'Calico').click();
  await expect(petDrawer.getByText('Third coat colour')).toBeVisible();
  await expect(petDrawer.getByText('Tertiary Coat')).toHaveCount(0);
  await button(petDrawer, 'Save pet').click();
  await expect(petDrawer).toBeHidden();

  const drawer = await openLog(page, 'Med');
  await button(drawer.getByRole('group', { name: 'Frequency' }), 'Custom interval').click();
  await expect(drawer.getByLabel('Every few days')).toBeVisible();
  await button(drawer, 'Cancel').click();
  await expect(drawer).toBeHidden();

  await section(page, 'Weight').click();
  const form = page.locator('.weight-inline-form');
  await form.getByLabel('WEIGHT (kg)').fill('4');
  await button(form, 'Log Weight').click();
  await expect(page.getByRole('columnheader', { name: 'Change', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Delta', exact: true })).toHaveCount(0);

  await button(page, 'Vet Sheet').click();
  const sheet = dialog(page, 'Vet and sitter summary');
  await expect(sheet.getByText('Not recorded').first()).toBeVisible();
  await button(sheet, 'Close summary').click();
  await expect(sheet).toBeHidden();
});

function btoaUtf8(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));
}
