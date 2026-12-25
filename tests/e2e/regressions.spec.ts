import type { Locator, Page } from '@playwright/test';
import {
  addDueVaccine, addFirstPet, addGivenVaccine, addMed, addPet, button, dialog, dumpDb, expect, openLog,
  perchMascot, petTab, pngFile, section, test,
} from './fixtures';

// Bugs found in the code review of 24 Dec 2026, each once through the real interface.

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00+08:00'));
});

/** Moves a medication into the past, which the forms cannot do. */
function backdateMed(page: Page, logs: Array<{ scheduled_for: string; logged_at: string }>) {
  return page.evaluate(async (entries) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('pet_booklet_db');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction(['medications', 'dose_logs'], 'readwrite');
    const meds = tx.objectStore('medications');
    const request = meds.getAll();
    request.onsuccess = () => {
      const med = { ...request.result[0], created_at: '2026-05-01T00:00:00.000Z' };
      meds.put(med);
      entries.forEach((entry, i) =>
        tx.objectStore('dose_logs').put({ id: `log-${i}`, medication_id: med.id, pet_id: med.pet_id, status: 'given', ...entry })
      );
    };
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, logs);
}

/** Logs a weight from the header clipboard. */
async function addWeight(page: Page, weightKg: string, date: string) {
  const drawer = await openLog(page, 'Weight');
  await drawer.getByLabel('Date Recorded').fill(date);
  await drawer.getByLabel('Weight (kg) *').fill(weightKg);
  await button(drawer, 'Log Weight').click();
  await expect(drawer).toBeHidden();
}

/** Computed white-space of the first match, for the notes line-break checks. */
function whiteSpace(locator: Locator) {
  return locator.evaluate((el) => getComputedStyle(el).whiteSpace);
}

/** Switches section and waits for the previous section's view to leave the DOM. */
async function switchSection(page: Page, name: string, newView: string, oldView: string) {
  await section(page, name).click();
  await expect(page.locator(oldView)).toHaveCount(0);
  await expect(page.locator(newView)).toBeVisible();
}

test('a mistyped year is refused in every form', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Register First Pet').click();
  const pet = dialog(page, 'Add pet');
  await pet.getByLabel('Pet name *').fill('Miso');
  const dob = pet.getByLabel(/date of birth/i);
  await dob.fill('0019-05-01');
  await button(pet, 'Save pet').click();
  await expect(pet.getByRole('alert')).toHaveText('Check the year of the date of birth.');
  await dob.fill('2019-05-01');
  await button(pet, 'Save pet').click();
  await expect(pet).toBeHidden();

  let drawer = await openLog(page, 'Med');
  await drawer.getByLabel('Name *', { exact: true }).fill('Amox');
  await drawer.getByLabel('Start Date').fill('0026-06-01');
  await button(drawer, 'Save Medication').click();
  await expect(drawer.getByRole('alert')).toHaveText('Check the year of the start date.');

  await button(drawer.getByRole('group', { name: 'What to add' }), 'Vaccine').click();
  await drawer.getByLabel('Vaccine Name *').fill('FVRCP');
  const due = drawer.getByLabel('Next Due Date');
  const suggested = await due.inputValue();
  await drawer.getByLabel('Date Given').fill('0026-06-01');
  await expect(due).toHaveValue(suggested);
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer.getByRole('alert')).toHaveText('Check the year of the date given.');

  await button(drawer.getByRole('group', { name: 'What to add' }), 'Weight').click();
  await drawer.getByLabel(/^Weight/).fill('4.2');
  await drawer.getByLabel(/date/i).filter({ visible: true }).fill('0026-06-01');
  await button(drawer, 'Log Weight').click();
  await expect(drawer.getByRole('alert')).toHaveText('Check the year of the weigh-in day.');

  const { medications, vaccines, weight_logs } = await dumpDb(page);
  expect([medications, vaccines, weight_logs]).toEqual([[], [], []]);
});

test('a new time today does not turn into missed doses', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addMed(page, 'Amox', '2026-06-01');
  await backdateMed(page, [
    { scheduled_for: '2026-06-14T08:00', logged_at: '2026-06-14T00:05:00.000Z' },
    { scheduled_for: '2026-06-15T08:00', logged_at: '2026-06-15T00:05:00.000Z' },
  ]);
  await page.reload();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'all_clear');

  await petTab(page, 'Miso').click();
  await section(page, 'Meds').click();
  await button(page, 'Edit Amox').click();
  const drawer = dialog(page, 'Edit Medication');
  await button(drawer, 'Add time').click();
  await drawer.getByLabel('Dose time 2', { exact: true }).fill('07:00');
  await button(drawer, 'Save Changes').click();
  await expect(drawer).toBeHidden();
  await expect(page.getByText('TIMES: 7:00 AM, 8:00 AM')).toBeVisible();
  await expect(perchMascot(page)).not.toHaveAttribute('data-mascot-state', 'overdue');
  await section(page, 'Today').click();
  await expect(page.getByText('POP LATE')).toHaveCount(0);
});

test('vaccine history follows a rename and a delete', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addGivenVaccine(page, 'Anti-Rabies', '2025-05-01', '2026-05-01');
  await addGivenVaccine(page, 'Anti-Rabies', '2026-05-20', '2027-05-20');
  await petTab(page, 'Miso').click();
  await section(page, 'Vaccines').click();
  await expect(page.getByText('Past doses (1)')).toBeVisible();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'all_clear');

  // It was the other vaccine after all, so the rabies jab is due again.
  await button(page, 'Edit Anti-Rabies').click();
  const drawer = dialog(page, 'Edit Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('FeLV');
  await button(drawer, 'Save Changes').click();
  await expect(page.getByText('Past doses')).toHaveCount(0);
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');

  await button(page, 'Delete Anti-Rabies').click();
  await button(page, 'Confirm delete of Anti-Rabies').click();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'all_clear');
});

test('a planned booster closes the old reminder once it is stamped', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addGivenVaccine(page, 'Anti-Rabies', '2025-06-01', '2026-06-01');
  await addDueVaccine(page, 'anti-rabies', '2026-06-10');
  await petTab(page, 'Miso').click();
  await section(page, 'Today').click();
  await button(page, 'Stamp anti-rabies as given').click();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'all_clear');
  await button(page, 'Undo stamp for anti-rabies').click();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');
  await expect(button(page, 'Stamp Anti-Rabies as given')).toBeVisible();
});

test('pressing Enter twice saves one medication', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  const drawer = await openLog(page, 'Med');
  const name = drawer.getByLabel('Name *', { exact: true });
  await name.fill('Amox');
  await name.press('Enter');
  // The form stays on screen while the drawer slides away.
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Enter');

  // A later Enter may hit the header Log button and open a fresh, empty clipboard.
  await expect
    .poll(async () => {
      if (!(await drawer.isVisible())) return 'closed';
      const value = await name.inputValue({ timeout: 500 }).catch(() => null);
      if (value === null) return 'closed';
      return value === '' ? 'reopened' : 'open';
    })
    .not.toBe('open');
  if (await drawer.isVisible()) {
    await expect(name).toHaveValue('');
    await page.keyboard.press('Escape');
  }
  await expect(drawer).toBeHidden();
  await expect(page.locator('.notice--error')).toHaveCount(0);
  await expect(page.locator('.drawer-error')).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Amox').first()).toBeVisible();
  expect((await dumpDb(page)).medications).toHaveLength(1);
});

test('Save waits for a sticker photo', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window);
    window.createImageBitmap = (async (...args: Parameters<typeof original>) => {
      await new Promise((resolve) => {
        Object.assign(window, { finishPhoto: resolve });
      });
      return original(...args);
    }) as typeof window.createImageBitmap;
  });
  await addFirstPet(page, 'Miso');
  const drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('FVRCP');
  await drawer.locator('input[type="file"]').setInputFiles(await pngFile(page));
  await expect(drawer.getByText('Processing...')).toBeVisible();
  await expect(button(drawer, 'Save Vaccine')).toBeDisabled();
  await page.evaluate(() => (window as unknown as { finishPhoto: () => void }).finishPhoto());
  await expect(drawer.getByRole('img', { name: 'Sticker / Document Photo preview' })).toBeVisible();
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();
  expect(String((await dumpDb(page)).vaccines[0].document_photo)).toMatch(/^data:image\/webp;base64,/);
});

test('selecting text past the edge keeps the drawer, a click beside it closes it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone the drawer covers the width and text is not selected with a mouse.');
  await addFirstPet(page, 'Miso');
  const drawer = await openLog(page, 'Med');
  const name = drawer.getByLabel('Name *', { exact: true });
  await name.fill('Amoxicillin');
  const box = (await name.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(20, box.y, { steps: 4 });
  await page.mouse.up();
  await expect(drawer).toBeVisible();
  await expect(name).toHaveValue('Amoxicillin');
  await page.mouse.click(20, 60);
  await expect(drawer).toBeHidden();
});

test('a weight in grams stays readable', async ({ page }) => {
  await addFirstPet(page, 'Pip', { species: 'Other' });
  for (const [weight, day] of [['0.028', '2026-06-01'], ['0.032', '2026-06-15']]) {
    const drawer = await openLog(page, 'Weight');
    await drawer.getByLabel('Date Recorded').fill(day);
    await drawer.getByLabel(/^Weight/).fill(weight);
    await button(drawer, 'Log Weight').click();
    await expect(drawer).toBeHidden();
  }
  await petTab(page, 'Pip').click();
  await section(page, 'Weight').click();
  await expect(page.getByRole('cell', { name: '0.032 kg', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: '+0.004 kg', exact: true })).toBeVisible();
});

test('editing a record that another tab deleted says so', async ({ page, context }) => {
  await addFirstPet(page, 'Miso');
  await addMed(page, 'Amox');
  await petTab(page, 'Miso').click();
  await section(page, 'Meds').click();
  await button(page, 'Edit Amox').click();
  const drawer = dialog(page, 'Edit Medication');
  await drawer.getByLabel('Dosage').fill('2 tabs');

  const other = await context.newPage();
  await other.goto('/');
  await petTab(other, 'Miso').click();
  await section(other, 'Meds').click();
  await button(other, 'Delete Amox').click();
  await button(other, 'Confirm delete of Amox and its dose history').click();
  await expect(other.getByText('No medication schedules yet')).toBeVisible();

  await button(drawer, 'Save Changes').click();
  await expect(page.getByText('Not saved: this record was deleted in another window.')).toBeVisible();
});

test('a given vaccine with no due date reads NO DUE DATE in the booklet and vet sheet', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();

  const drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('Microchip');
  await drawer.getByLabel('Date Given').fill('2026-05-01');
  await drawer.getByLabel('Next Due Date').fill('');
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();

  await section(page, 'Vaccines').click();
  const card = page
    .locator('.vaccine-card')
    .filter({ has: page.getByRole('heading', { name: 'Microchip', exact: true }) });
  await expect(card.locator('.vaccine-card__status-tag')).toHaveText('NO DUE DATE');
  await expect(card.getByText('UP TO DATE')).toHaveCount(0);
  await expect(page.getByText('UP TO DATE')).toHaveCount(0);

  await button(page, 'Vet Sheet').click();
  const sheet = dialog(page, 'Vet and sitter summary');
  const row = sheet.locator('tr').filter({ hasText: 'Microchip' });
  await expect(row.getByText('NO DUE DATE', { exact: true })).toBeVisible();
  await expect(row.getByText('UP TO DATE', { exact: true })).toHaveCount(0);
  await expect(sheet.getByText('UP TO DATE', { exact: true })).toHaveCount(0);
  await button(sheet, 'Close summary').click();
  await expect(sheet).toBeHidden();
});

test('multi-line notes keep their line breaks across the booklet and vet sheet', async ({ page }) => {
  const notes = 'Line one\nLine two';
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();

  let drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('FVRCP');
  await drawer.locator('form:not([hidden])').getByLabel('Notes', { exact: true }).fill(notes);
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();

  drawer = await openLog(page, 'Med');
  await drawer.getByLabel('Name *', { exact: true }).fill('Amox');
  await drawer.locator('form:not([hidden])').getByLabel('Notes', { exact: true }).fill(notes);
  await button(drawer, 'Save Medication').click();
  await expect(drawer).toBeHidden();

  await switchSection(page, 'Passport', '.passport-view', '.today-strip');
  await button(page, 'Edit profile of Miso').click();
  const editForm = page.locator('.passport-edit-form');
  await editForm.getByLabel('Notes', { exact: true }).fill(notes);
  await button(editForm, 'Save changes to Miso').click();
  await expect(editForm).toBeHidden();

  const passportNote = page.locator('.passport-view .passport-notes-box__text');
  await expect(passportNote).toBeVisible();
  expect(await passportNote.evaluate((el) => el.textContent)).toBe(notes);
  expect(await whiteSpace(passportNote)).toBe('pre-line');

  await switchSection(page, 'Vaccines', '.vaccine-booklet', '.passport-view');
  const vaccineNote = page.locator('.vaccine-booklet .vaccine-card__notes');
  await expect(vaccineNote).toBeVisible();
  expect(await vaccineNote.evaluate((el) => el.textContent)).toBe(notes);
  expect(await whiteSpace(vaccineNote)).toBe('pre-line');

  await switchSection(page, 'Meds', '.meds-view', '.vaccine-booklet');
  // An active medication with a dose today renders its notes in the dose card.
  const medNote = page.locator('.meds-view .blister-card__notes');
  await expect(medNote).toBeVisible();
  expect(await medNote.evaluate((el) => el.textContent)).toBe(notes);
  expect(await whiteSpace(medNote)).toBe('pre-line');

  await switchSection(page, 'Today', '.today-strip', '.meds-view');
  const todayNote = page.locator('.today-strip .blister-card__notes');
  await expect(todayNote).toBeVisible();
  expect(await todayNote.evaluate((el) => el.textContent)).toBe(notes);
  expect(await whiteSpace(todayNote)).toBe('pre-line');

  await button(page, 'Vet Sheet').click();
  const sheet = dialog(page, 'Vet and sitter summary');
  const tableNote = sheet.locator('.vet-table__notes').filter({ hasText: 'Line one' }).first();
  await expect(tableNote).toBeVisible();
  expect(await tableNote.evaluate((el) => el.textContent)).toBe(notes);
  expect(await whiteSpace(tableNote)).toBe('pre-line');
  expect(await whiteSpace(sheet.locator('.vet-clinical-notes'))).toBe('pre-wrap');
  await button(sheet, 'Close summary').click();
  await expect(sheet).toBeHidden();
});

test('leaving an edited passport with unsaved changes asks first', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();
  await section(page, 'Passport').click();
  await expect(page.getByRole('heading', { name: 'Pet passport & profile' })).toBeVisible();

  await button(page, 'Edit profile of Miso').click();
  const form = page.locator('.passport-edit-form');
  await expect(form).toBeVisible();
  await form.getByLabel('Breed').fill('Calico');
  await button(page, 'Cancel editing Miso').click();

  const unsaved = page.getByText('You have unsaved profile changes.');
  const keepEditing = button(page, 'Keep editing');
  const discard = button(page, 'Discard changes');
  await expect(unsaved).toHaveCount(1);
  await expect(keepEditing).toBeVisible();
  await expect(discard).toBeVisible();
  await expect(keepEditing).toBeFocused();

  // Another tab click while the guard is up keeps the same single guard.
  await section(page, 'Vaccines').click();
  await expect(unsaved).toHaveCount(1);
  await expect(keepEditing).toBeVisible();

  await keepEditing.click();
  await expect(unsaved).toBeHidden();
  await expect(section(page, 'Passport')).toHaveAttribute('aria-current', 'page');
  await expect(form).toBeVisible();
  await expect(form.getByLabel('Breed')).toHaveValue('Calico');
  await expect(button(page, 'Cancel editing Miso')).toBeFocused();

  await button(page, 'Cancel editing Miso').click();
  await expect(unsaved).toHaveCount(1);
  await expect(keepEditing).toBeFocused();
  await discard.click();
  await expect(unsaved).toBeHidden();
  await expect(form).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Miso', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Miso', exact: true })).toBeFocused();
  await expect(page.getByText('Breed not specified')).toBeVisible();
});

test('the overdue mascot asks before leaving an edited passport', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addGivenVaccine(page, 'Anti-Rabies', '2025-05-01', '2026-05-01');
  await petTab(page, 'Miso').click();
  await section(page, 'Passport').click();
  await button(page, 'Edit profile of Miso').click();
  const form = page.locator('.passport-edit-form');
  await form.getByLabel('Breed').fill('Calico');

  const unsaved = page.getByText('You have unsaved profile changes.');
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');
  await perchMascot(page).click({ force: true });
  await expect(unsaved).toHaveCount(1);
  await expect(button(page, 'Keep editing')).toBeFocused();
  await expect(section(page, 'Passport')).toHaveAttribute('aria-current', 'page');
  await expect(form.getByLabel('Breed')).toHaveValue('Calico');

  await button(page, 'Keep editing').click();
  await expect(unsaved).toBeHidden();
  await expect(form.getByLabel('Breed')).toHaveValue('Calico');

  await perchMascot(page).click({ force: true });
  await expect(unsaved).toHaveCount(1);
  await button(page, 'Discard changes').click();
  await expect(unsaved).toBeHidden();
  await expect(section(page, 'Today')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Overdue Care' })).toBeVisible();
  await expect(page.locator('#overdue-anchor')).toBeFocused();
  expect((await dumpDb(page)).pets[0].breed ?? '').toBe('');
});

test('discarding an edited passport for another section lands focus on the new heading', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();
  await section(page, 'Passport').click();
  await button(page, 'Edit profile of Miso').click();
  const form = page.locator('.passport-edit-form');
  await form.getByLabel('Breed').fill('Calico');
  await button(page, 'Cancel editing Miso').click();

  const unsaved = page.getByText('You have unsaved profile changes.');
  await expect(unsaved).toHaveCount(1);
  await section(page, 'Vaccines').click();
  await expect(unsaved).toHaveCount(1);
  await button(page, 'Discard changes').click();
  await expect(unsaved).toBeHidden();
  await expect(section(page, 'Vaccines')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.vaccine-booklet__title')).toBeFocused();
  await expect(form).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test('saving a new pet from an edited passport asks before jumping to Today', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();
  await section(page, 'Passport').click();
  await button(page, 'Edit profile of Miso').click();
  const form = page.locator('.passport-edit-form');
  await form.getByLabel('Breed').fill('Calico');

  const unsaved = page.getByText('You have unsaved profile changes.');
  const addPetFromLog = async (name: string) => {
    let drawer = await openLog(page, 'Vaccine');
    await button(drawer.getByRole('group', { name: 'What to add' }), 'Pet').click();
    drawer = dialog(page, 'Add pet');
    await drawer.getByLabel('Pet name *').fill(name);
    await button(drawer, 'Save pet').click();
    await expect(drawer).toBeHidden();
  };

  await addPetFromLog('Biscuit');
  // The new pet is saved; only leaving the edited passport waits for a choice.
  await expect(petTab(page, 'Biscuit')).toBeVisible();
  await expect(unsaved).toHaveCount(1);
  await expect(section(page, 'Passport')).toHaveAttribute('aria-current', 'page');
  await button(page, 'Keep editing').click();
  await expect(unsaved).toBeHidden();
  await expect(form.getByLabel('Breed')).toHaveValue('Calico');

  await addPetFromLog('Rex');
  await expect(petTab(page, 'Rex')).toBeVisible();
  await expect(unsaved).toHaveCount(1);
  await button(page, 'Discard changes').click();
  await expect(unsaved).toBeHidden();
  await expect(section(page, 'Today')).toHaveAttribute('aria-current', 'page');
  await expect(petTab(page, 'All Pets')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('section.pet-section')).toHaveCount(3);
  await expect(page.locator('.pet-section__name').first()).toBeFocused();
});

test('cancelling a delete returns keyboard focus to that row delete button', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await petTab(page, 'Miso').click();
  await addGivenVaccine(page, 'Anti-Rabies', '2026-05-01', '2027-05-01');
  await addMed(page, 'Amox');

  await section(page, 'Weight').click();
  const inline = page.locator('.weight-inline-form');
  await inline.getByLabel('WEIGHT (kg)').fill('4');
  await inline.getByLabel('DATE').fill('2026-06-01');
  await button(inline, 'Log Weight').click();
  await expect(inline.getByLabel('WEIGHT (kg)')).toHaveValue('');
  const weightDelete = page.locator('.weight-delete-btn').first();
  await expect(weightDelete).toBeVisible();
  await weightDelete.focus();
  await page.keyboard.press('Enter');
  const keep = button(page, 'Keep');
  await expect(keep).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.weight-delete-btn').first()).toBeFocused();

  await section(page, 'Vaccines').click();
  const vaccineDelete = button(page, 'Delete Anti-Rabies');
  await expect(vaccineDelete).toBeVisible();
  await vaccineDelete.focus();
  await page.keyboard.press('Enter');
  const vaccineCancel = button(page, 'Cancel delete of Anti-Rabies');
  await expect(vaccineCancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Delete Anti-Rabies')).toBeFocused();

  await section(page, 'Meds').click();
  const medDelete = button(page, 'Delete Amox');
  await expect(medDelete).toBeVisible();
  await medDelete.focus();
  await page.keyboard.press('Enter');
  const medCancel = button(page, 'Cancel delete of Amox');
  await expect(medCancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Delete Amox')).toBeFocused();
});

test('printing a page without the vet sheet leaves the controls out', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Rex', { species: 'Dog' });
  await addGivenVaccine(page, 'Anti-Rabies', '2025-05-01', '2026-05-01');
  await addGivenVaccine(page, 'Anti-Rabies', '2026-05-20', '2027-05-20');
  await addMed(page, 'Amox', '2026-06-15');
  await addWeight(page, '4.2', '2026-06-01');
  await addWeight(page, '4.25', '2026-06-10');

  // A microchip gives Passport its copy control to hide in print.
  await section(page, 'Passport').click();
  await button(page, 'Edit profile of Rex').click();
  const editForm = page.locator('.passport-edit-form');
  await editForm.getByLabel('Microchip ID').fill('985112004567890');
  await button(editForm, 'Save changes to Rex').click();
  await expect(editForm).toBeHidden();

  const hiddenInPrint = [
    '.blister-skip-btn',
    '.pet-section__footer',
    '.weight-delete-btn',
    '.weight-pet-selector',
    '.passport-photo-hint',
    '.passport-copy-btn',
  ];

  for (const name of ['Today', 'Vaccines', 'Meds', 'Weight', 'Passport']) {
    await page.emulateMedia({ media: 'screen' });
    await section(page, name).click();
    await expect(section(page, name)).toHaveAttribute('aria-current', 'page');

    // First prove each section has its content and interactive controls on screen.
    if (name === 'Today') {
      await expect(page.locator('section.pet-section')).toHaveCount(2);
      await expect(page.locator('.blister-skip-btn').first()).toBeVisible();
      await expect(page.locator('.pet-section__footer').first()).toBeVisible();
    } else if (name === 'Vaccines') {
      await expect(page.getByRole('heading', { name: 'Vaccination Booklet' })).toBeVisible();
      await expect(page.locator('.vaccine-past__item').first()).toBeAttached();
    } else if (name === 'Meds') {
      await expect(page.getByRole('heading', { name: 'Medications & Preventatives' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Amox', exact: true }).first()).toBeVisible();
    } else if (name === 'Weight') {
      await expect(page.getByRole('heading', { name: /^Weight Chart/ }).first()).toBeVisible();
      await expect(page.locator('.weight-pet-selector')).toBeVisible();
      await expect(page.locator('.weight-delete-btn').first()).toBeVisible();
    } else {
      await expect(page.getByRole('heading', { name: 'Pet passport & profile' })).toBeVisible();
      await expect(page.locator('.passport-photo-hint').first()).toBeVisible();
      await expect(page.locator('.passport-copy-btn').first()).toBeVisible();
    }

    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Booklet sections' })).toBeHidden();
    await expect(perchMascot(page)).toBeHidden();
    await expect(
      page.locator('.booklet-workspace :is(.btn-ink, .btn-paper, .undo-pill)').filter({ visible: true })
    ).toHaveCount(0);
    for (const selector of hiddenInPrint) {
      await expect(page.locator(selector).filter({ visible: true }), `${name}: ${selector}`).toHaveCount(0);
    }

    // The records themselves stay on the printed page.
    if (name === 'Today') {
      await expect(page.getByRole('heading', { name: 'Miso', exact: true }).first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Rex', exact: true }).first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Amox', exact: true }).first()).toBeVisible();
    } else if (name === 'Vaccines') {
      await expect(page.getByRole('heading', { name: 'Vaccination Booklet' })).toBeVisible();
      await expect(page.locator('.vaccine-past__item').filter({ visible: true })).toHaveCount(1);
      const pastMeta = page.locator('.vaccine-past__meta').filter({ visible: true });
      await expect(pastMeta).toHaveCount(1);
      await expect(pastMeta).toContainText('GIVEN · 1 MAY 2025');
    } else if (name === 'Meds') {
      await expect(page.getByRole('heading', { name: 'Amox', exact: true }).first()).toBeVisible();
    } else if (name === 'Weight') {
      await expect(page.getByRole('heading', { name: /^Weight Chart/ }).first()).toBeVisible();
      await expect(page.locator('.weight-ledger-table').filter({ visible: true })).toBeVisible();
    } else {
      await expect(page.locator('.passport-card').filter({ visible: true })).toHaveCount(2);
      await expect(page.getByRole('heading', { name: 'Rex', exact: true }).first()).toBeVisible();
    }
  }
});
