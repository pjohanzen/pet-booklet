import {
  addDueVaccine, addFirstPet, addGivenVaccine, addMed, button, dialog, dumpDb, expect, openLog,
  perchMascot, section, test,
} from './fixtures';

test.beforeEach(async ({ page }) => {
  // Before the 8:00 dose, so it is due rather than late.
  await page.clock.setFixedTime(new Date('2026-06-15T07:30:00+08:00'));
});

test('5: a daily dose is popped, undone and skipped, and survives reloads', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addMed(page, 'Amox');
  const pop = button(page, 'Mark Amox (8:00 AM) as given');

  await pop.click();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'celebrate_action');
  await expect(page.getByText('GIVEN · 7:30 AM')).toBeVisible();
  await page.reload();
  await expect(page.getByText('GIVEN · 7:30 AM')).toBeVisible();

  await button(page, 'Undo Amox (8:00 AM)').click();
  await expect(pop).toBeVisible();
  expect((await dumpDb(page)).dose_logs).toEqual([]);

  await button(page, 'Skip Amox (8:00 AM)').click();
  await expect(page.getByText('SKIPPED · 7:30 AM')).toBeVisible();
  await page.reload();
  await expect(page.getByText('SKIPPED · 7:30 AM')).toBeVisible();
  expect((await dumpDb(page)).dose_logs.map((l) => l.status)).toEqual(['skipped']);
});

test('5b: a double click logs the dose once', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addMed(page, 'Amox');
  await button(page, 'Mark Amox (8:00 AM) as given').dblclick();
  await expect(page.getByText('GIVEN · 7:30 AM')).toBeVisible();
  // A second write would have landed by the time a reload has finished.
  await page.reload();
  await expect(page.getByText('GIVEN · 7:30 AM')).toBeVisible();
  expect((await dumpDb(page)).dose_logs).toHaveLength(1);
});

test('6: the overdue mascot jumps to the item, which can be stamped and undone', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addGivenVaccine(page, 'Anti-Rabies', '2025-05-01', '2026-05-01');
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');
  await page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name: 'Miso' }).click();
  await section(page, 'Weight').click();
  await expect(page.getByRole('heading', { name: 'Weight Chart — Miso' })).toBeVisible();

  // The overdue animation never holds still, so Playwright cannot wait for it to.
  await perchMascot(page).click({ force: true });
  await expect(section(page, 'Today')).toHaveAttribute('aria-current', 'page');
  const stamp = button(page, 'Stamp Anti-Rabies as given');
  await expect(stamp).toBeInViewport();
  await expect(page.locator('#overdue-anchor')).toBeFocused();

  await stamp.click();
  await expect(page.getByText('GIVEN · 15 JUN 2026')).toBeVisible();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'all_clear');

  // Undo is offered next to the stamp, so take it before leaving the view.
  await button(page, 'Undo stamp for Anti-Rabies').click();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');
  await expect(button(page, 'Stamp Anti-Rabies as given')).toBeVisible();
  const { vaccines } = await dumpDb(page);
  expect(vaccines.map((v) => v.date_given)).toEqual(['2025-05-01']);

  await button(page, 'Stamp Anti-Rabies as given').click();
  await expect(page.getByText('GIVEN · 15 JUN 2026')).toBeVisible();
  await section(page, 'Vaccines').click();
  await page.getByText('Past doses (1)').click();
  await expect(page.locator('.vaccine-past__item')).toContainText('GIVEN · 1 MAY 2025');
});

test('6b: a planned dose that is past due is stamped and restored by Undo', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addDueVaccine(page, 'Anti-Rabies', '2026-06-01');
  await button(page, 'Stamp Anti-Rabies as given').click();
  await expect(page.getByText('GIVEN · 15 JUN 2026')).toBeVisible();
  await button(page, 'Undo stamp for Anti-Rabies').click();
  await expect(button(page, 'Stamp Anti-Rabies as given')).toBeVisible();
  await expect(perchMascot(page)).toHaveAttribute('data-mascot-state', 'overdue');
});

test('7: presets follow the species; a vaccine can be edited and deleted', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  let drawer = await openLog(page, 'Vaccine');
  await expect(button(drawer, 'FVRCP (3-in-1)')).toBeVisible();
  await expect(button(drawer, 'FeLV')).toBeVisible();
  await expect(button(drawer, '5-in-1 (DHPP)')).toHaveCount(0);
  await button(drawer.getByRole('group', { name: 'What to add' }), 'Pet').click();
  const addPetDrawer = dialog(page, 'Add pet');
  await addPetDrawer.getByLabel('Pet name *').fill('Biscuit');
  await button(addPetDrawer.getByRole('group', { name: 'Species' }), 'Dog').click();
  await button(addPetDrawer, 'Save pet').click();
  await expect(addPetDrawer).toBeHidden();

  drawer = await openLog(page, 'Vaccine');
  await button(drawer.getByRole('group', { name: 'Pet', exact: true }), 'Biscuit').click();
  await expect(button(drawer, '5-in-1 (DHPP)')).toBeVisible();
  await expect(button(drawer, 'Kennel Cough')).toBeVisible();
  await expect(button(drawer, 'FVRCP (3-in-1)')).toHaveCount(0);
  await button(drawer, 'Kennel Cough').click();
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();

  await section(page, 'Vaccines').click();
  await button(page, 'Edit Kennel Cough for Biscuit').click();
  const edit = dialog(page, 'Edit Vaccine');
  await edit.getByLabel('Clinic / Vet').fill('Northside Clinic');
  await button(edit, 'Save Changes').click();
  await expect(edit).toBeHidden();
  await expect(page.locator('.vaccine-card')).toContainText('Northside Clinic');

  await button(page, 'Delete Kennel Cough for Biscuit').click();
  await button(page, 'Cancel delete of Kennel Cough for Biscuit').click();
  await expect(page.locator('.vaccine-card')).toHaveCount(1);
  await button(page, 'Delete Kennel Cough for Biscuit').click();
  await button(page, 'Confirm delete of Kennel Cough for Biscuit').click();
  await expect(page.getByText('No vaccination records yet')).toBeVisible();
  expect((await dumpDb(page)).vaccines).toEqual([]);
});
