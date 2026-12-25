import { addFirstPet, addPet, expect, expectImage, perchMascot, petTab, test } from './fixtures';

test.use({ serviceWorkers: 'allow' });

test('13: after one visit the booklet works offline, fonts and mascots included', async ({ page, context }) => {
  await addFirstPet(page, 'Miso', { companion: true });
  await addPet(page, 'Biscuit', { species: 'Dog' });
  // Active means the precache is complete; clientsClaim then takes this page over.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pet Booklet' })).toBeVisible();
  await expect(petTab(page, 'Miso')).toBeVisible();
  await expect(petTab(page, 'Biscuit')).toBeVisible();
  await expectImage(perchMascot(page).locator('img'));

  await petTab(page, 'Miso').click();
  const companion = page.locator('.mascot-perch-zone [data-mascot-kind="custom"]');
  await expect(companion).toBeVisible();
  for (const layer of await companion.locator('img').all()) await expectImage(layer);

  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
  );
  for (const family of ['Fraunces Variable', 'IBM Plex Sans', 'IBM Plex Mono']) {
    expect(loaded, family).toContain(family);
  }
  await context.setOffline(false);
});

test('13b: every custom mascot layer answers 200', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  const layers = [...new Set(sw.match(/mascot\/custom\/[^"']+\.png/g))];
  expect(layers).toHaveLength(148);
  const failed: string[] = [];
  for (const layer of layers) {
    const response = await request.get(`/${layer}`);
    if (response.status() !== 200 || !response.headers()['content-type']?.startsWith('image/png')) {
      failed.push(`${response.status()} ${layer}`);
    }
  }
  expect(failed).toEqual([]);
});
