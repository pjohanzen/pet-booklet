import {
  addDueVaccine, addFirstPet, addPet, button, dialog, dumpDb, expect, expectBox, expectImage,
  fillPet, openLog, perchMascot, petSection, petTab, section, STORES, test,
} from './fixtures';

test('1: a fresh browser shows the empty booklet with the box cat', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('button', { name: 'Tortoiseshell cat peeking out of a cardboard carrier box' });
  await expectBox(box);
  await expectImage(box.locator('img'));
  await expect(box.locator('img')).toHaveAttribute('src', /tortie-box/);
  await expect(button(page, 'Register First Pet')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Pets' })).toHaveCount(0);
  expect((await dumpDb(page)).pets).toEqual([]);
});

test('2: add a cat with a photo and companion, then a dog', async ({ page }) => {
  const layers = new Map<string, number | null>();
  page.on('request', (r) => {
    if (r.url().includes('/mascot/custom/')) layers.set(r.url(), null);
  });
  page.on('response', (r) => {
    if (layers.has(r.url())) layers.set(r.url(), r.status());
  });

  await addFirstPet(page, 'Miso', { photo: true, companion: true });
  await addPet(page, 'Biscuit', { species: 'Dog' });
  await petTab(page, 'Miso').click();

  const companion = page.locator('.mascot-perch-zone [data-mascot-kind="custom"]');
  await expectBox(companion);
  await expectImage(companion.locator('img.paper-doll-lineart'));
  await expectBox(companion.locator('[data-layer="base"]'));

  await expect.poll(() => [...layers.values()].filter((status) => status !== 200)).toEqual([]);
  expect([...layers.keys()].some((url) => url.endsWith('.png'))).toBe(true);

  const { pets } = await dumpDb(page);
  expect(pets.map((p) => [p.name, p.species]).sort()).toEqual([['Biscuit', 'dog'], ['Miso', 'cat']]);
  const photo = pets.find((p) => p.name === 'Miso')!.photo as string;
  expect(photo).toMatch(/^data:image\/(webp|jpeg);base64,/);
  const size = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, photo);
  expect(Math.max(...size)).toBe(512);
});

test('3: every companion archetype renders, and patterns follow it', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Register First Pet').click();
  const drawer = dialog(page, 'Add pet');
  await button(drawer, 'Custom Companion').click();
  const preview = drawer.locator('.mascot-customizer__perch [data-mascot-kind="custom"]');
  const lineart = preview.locator('img.paper-doll-lineart');

  await button(drawer, 'Tabby').click();
  await expect(button(drawer, 'Tabby')).toHaveAttribute('aria-pressed', 'true');
  const seen = new Set<string>();
  for (const [label, archetype] of [
    ['Cat', 'cat'],
    ['Pointy-Ear Dog', 'dog-pointy'],
    ['Floppy-Ear Dog', 'dog-floppy'],
    ['Fluffy Dog', 'dog-fluffy'],
  ]) {
    const chip = button(drawer.locator('.mascot-customizer__controls'), label);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(preview).toHaveAttribute('data-mascot-archetype', archetype);
    await expectBox(preview);
    await expectImage(lineart);
    // The old look stays up until the new layers are decoded.
    await expect.poll(async () => seen.has((await lineart.getAttribute('src'))!)).toBe(false);
    seen.add((await lineart.getAttribute('src'))!);
    if (archetype !== 'cat') {
      for (const catOnly of ['Tabby', 'Tuxedo', 'Tortie', 'Calico', 'Siamese']) {
        await expect(button(drawer, catOnly)).toHaveCount(0);
      }
      await expect(drawer.getByRole('button', { name: /^(Solid|Bicolor|Spotted|Tan Points|Patched)$/, pressed: true })).toHaveCount(1);
    }
  }
});

test('4: All Pets has one section per pet with its own quick actions', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });

  await expectImage(perchMascot(page).locator('img'));
  await expect(perchMascot(page).locator('img')).toHaveAttribute('src', /tortie/);
  await expect(page.locator('section.pet-section')).toHaveCount(2);
  for (const name of ['Miso', 'Biscuit']) {
    for (const action of ['Schedule Med', 'Add Vaccine', 'Log Weight']) {
      await expect(button(petSection(page, name), `${action} for ${name}`)).toBeVisible();
    }
  }

  await button(petSection(page, 'Biscuit'), 'Add Vaccine for Biscuit').click();
  const drawer = dialog(page, 'Quick-Add Clipboard');
  await expect(button(drawer.getByRole('group', { name: 'Pet', exact: true }), 'Biscuit')).toHaveAttribute('aria-pressed', 'true');
  await drawer.getByLabel('Vaccine Name *').fill('Anti-Rabies');
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();
  const db = await dumpDb(page);
  expect(db.vaccines).toHaveLength(1);
  expect(db.vaccines[0].pet_id).toBe(db.pets.find((p) => p.name === 'Biscuit')!.id);
});

test('15: deleting a pet removes all its records and the last one empties the booklet', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });
  for (const name of ['Miso', 'Biscuit']) {
    await petTab(page, name).click();
    await addDueVaccine(page, 'Anti-Rabies', '2020-01-01');
    let drawer = await openLog(page, 'Med');
    await drawer.getByLabel('Name *', { exact: true }).fill('Amox');
    await button(drawer, 'Save Medication').click();
    await expect(drawer).toBeHidden();
    await button(page, 'Skip Amox (8:00 AM)').click();
    await expect(page.getByText('SKIPPED ·')).toBeVisible();
    drawer = await openLog(page, 'Weight');
    await drawer.getByLabel('Weight (kg) *').fill('4');
    await button(drawer, 'Log Weight').click();
    await expect(drawer).toBeHidden();
  }
  const before = await dumpDb(page);
  const id = (name: string) => before.pets.find((p) => p.name === name)!.id;
  for (const store of ['vaccines', 'medications', 'dose_logs', 'weight_logs'] as const) {
    expect(before[store], store).toHaveLength(2);
  }

  await petTab(page, 'Miso').click();
  await section(page, 'Passport').click();
  await button(page, 'Delete Miso').click();
  await button(page, 'Delete Miso for good').click();
  await expect(petTab(page, 'Miso')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pet passport & profile' })).toBeVisible();
  await expect(petTab(page, 'All Pets')).toHaveAttribute('aria-current', 'true');
  const after = await dumpDb(page);
  expect(after.pets.map((p) => p.id)).toEqual([id('Biscuit')]);
  for (const store of STORES.filter((s) => s !== 'pets' && s !== 'settings')) {
    expect(after[store].map((r) => r.pet_id), store).toEqual([id('Biscuit')]);
  }

  await petTab(page, 'Biscuit').click();
  await section(page, 'Passport').click();
  await button(page, 'Delete Biscuit').click();
  await button(page, 'Delete Biscuit for good').click();
  await expect(button(page, 'Register First Pet')).toBeVisible();
  const empty = await dumpDb(page);
  for (const store of STORES.filter((s) => s !== 'settings')) expect(empty[store], store).toEqual([]);
});

test('2b: the Add pet drawer opened from the drawer "Pet" tab saves a pet', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await button(page, 'Log').click();
  await button(dialog(page, 'Quick-Add Clipboard').getByRole('group', { name: 'What to add' }), 'Pet').click();
  await fillPet(page, 'Nori');
});
