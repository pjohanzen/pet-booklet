import { addFirstPet, addPet, button, expect, expectImage, perchMascot, petTab, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

/** Animations the browser itself runs (CSS and Web Animations), anywhere inside. */
const runningAnimations = (mascot: Locator) =>
  mascot.evaluate((el) =>
    el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length
  );

/** The paper-doll rig is moved from script, so also watch it hold still over time. */
async function expectRigStill(mascot: Locator) {
  const rig = mascot.locator('.paper-doll-rig');
  const transform = () => rig.evaluate((el) => getComputedStyle(el).transform);
  const first = await transform();
  await mascot.page().waitForTimeout(800);
  expect(await transform()).toBe(first);
}

async function expectBothStatic(page: Page) {
  await petTab(page, 'All Pets').click();
  const tortie = perchMascot(page);
  await expect(tortie).toHaveAttribute('data-nap-mode', 'true');
  await expect(tortie.locator('img')).toHaveAttribute('src', /\/mascot\/png\/tortie-[a-z]+\.png$/);
  await expectImage(tortie.locator('img'));

  await petTab(page, 'Miso').click();
  const companion = page.locator('.mascot-perch-zone [data-mascot-kind="custom"]');
  await expect(companion).toHaveAttribute('data-nap-mode', 'true');
  await expectImage(companion.locator('img.paper-doll-lineart'));
  expect(await runningAnimations(companion)).toBe(0);
  await expectRigStill(companion);
}

async function seed(page: Page) {
  await addFirstPet(page, 'Miso', { companion: true });
  await addPet(page, 'Biscuit', { species: 'Dog' });
}

test('12: nap mode keeps both mascots still, and stays on after a reload', async ({ page }) => {
  await seed(page);
  const tortie = perchMascot(page);
  await expect(tortie).toHaveAttribute('data-nap-mode', 'false');
  await expect(tortie.locator('img')).toHaveAttribute('src', /\/mascot\/gifs\/tortie-[a-z]+\.gif$/);

  const nap = page.getByRole('banner').getByRole('button', { name: /^(Let cat nap|Cat napping)$/ });
  await expect(nap).toHaveAttribute('aria-pressed', 'false');
  await nap.click();
  await expect(nap).toHaveAttribute('aria-pressed', 'true');
  await expectBothStatic(page);

  await page.reload();
  await expect(nap).toHaveAttribute('aria-pressed', 'true');
  await expectBothStatic(page);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('12b: both mascots are still without nap mode', async ({ page }) => {
    await seed(page);
    const nap = page.getByRole('banner').getByRole('button', { name: /^(Let cat nap|Cat napping)$/ });
    await expect(nap).toHaveAttribute('aria-pressed', 'false');
    await expectBothStatic(page);
  });

  test('12c: the empty-state box cat is still', async ({ page }) => {
    await page.goto('/');
    const box = page.getByRole('button', { name: 'Tortoiseshell cat peeking out of a cardboard carrier box' });
    await expect(box.locator('img')).toHaveAttribute('src', /\/mascot\/png\/tortie-box\.png$/);
    await expectImage(box.locator('img'));
    await expect(button(page, 'Register First Pet')).toBeVisible();
  });
});
