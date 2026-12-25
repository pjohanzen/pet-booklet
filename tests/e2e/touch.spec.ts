import {
  addDueVaccine, addFirstPet, addMed, addPet, button, dialog, expect, openLog, pngFile, section, test,
} from './fixtures';
import type { Locator, Page } from '@playwright/test';

/**
 * Allowed exceptions, each with its reason:
 * - inputs hidden with .visually-hidden: the visible label or button that opens them is checked instead;
 * - the weight chart slider: the whole chart is the target, far larger than 44px;
 * - a checkbox, radio or colour well inside a <label>: the whole label is the target, so the label is measured.
 */
const EXEMPT = '.visually-hidden, .visually-hidden *, [role="slider"]';

/** Visible buttons, links and inputs in `scope` smaller than 44x44. */
async function smallTargets(scope: Locator) {
  return scope.evaluate((root, exempt) => {
    const found: string[] = [];
    const targets = root.querySelectorAll<HTMLElement>(
      'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [role="slider"]'
    );
    for (const el of targets) {
      if (el.matches(exempt) || el.closest('[aria-hidden="true"], [inert]')) continue;
      const label = el.matches('input[type="checkbox"], input[type="radio"], input[type="color"]') ? el.closest('label') : null;
      const rect = (label ?? el).getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || style.display === 'none') continue;
      if (rect.width < 44 || rect.height < 44) {
        const name = el.getAttribute('aria-label') || el.textContent?.trim() || el.getAttribute('name') || el.className;
        found.push(`${el.tagName.toLowerCase()} "${name.slice(0, 40)}" ${Number(rect.width.toFixed(1))}x${Number(rect.height.toFixed(1))}`);
      }
    }
    return found;
  }, EXEMPT);
}

async function check(page: Page, where: string, scope: Locator = page.locator('body')) {
  await expect(scope).toBeVisible();
  expect.soft(await smallTargets(scope), where).toEqual([]);
}

async function checkDrawer(page: Page, name: string, where = name) {
  const drawer = dialog(page, name);
  await expect(drawer).toBeVisible();
  // Wait for the slide-in, so sizes are final.
  await expect
    .poll(() => drawer.evaluate((el) => getComputedStyle(el).transform))
    .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  await check(page, where, drawer);
}

test('17: on a phone every button, link and input is at least 44x44', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch targets are a phone rule; desktop keeps the compact look');
  await page.clock.setFixedTime(new Date('2026-06-15T07:30:00+08:00'));
  await page.goto('/');
  await check(page, 'empty state');

  await button(page, 'Register First Pet').click();
  await checkDrawer(page, 'Add pet');
  await button(dialog(page, 'Add pet'), 'Custom Companion').click();
  await checkDrawer(page, 'Add pet', 'Add pet with companion customizer');
  await page.keyboard.press('Escape');

  await addFirstPet(page, 'Miso', { allergies: 'Chicken' });
  await addPet(page, 'Biscuit', { species: 'Dog' });
  await check(page, 'All Pets today');

  await page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name: 'Miso' }).click();
  await addMed(page, 'Amox');
  await addDueVaccine(page, 'Deworming', '2026-06-01');
  let drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('Anti-Rabies');
  await drawer.locator('input[type="file"]').setInputFiles(await pngFile(page, 300, 200));
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();
  for (const kg of ['4', '4.4']) {
    drawer = await openLog(page, 'Weight');
    await drawer.getByLabel('Weight (kg) *').fill(kg);
    await button(drawer, 'Log Weight').click();
    await expect(drawer).toBeHidden();
  }

  await page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name: 'Miso' }).click();
  for (const name of ['Today', 'Vaccines', 'Meds', 'Weight', 'Passport']) {
    await section(page, name).click();
    await expect(section(page, name)).toHaveAttribute('aria-current', 'page');
    await check(page, `Miso, ${name}`);
  }

  await section(page, 'Vaccines').click();
  await button(page, 'Delete Anti-Rabies').click();
  await check(page, 'vaccine delete confirmation');
  await button(page, 'Cancel delete of Anti-Rabies').click();
  await button(page, 'View sticker photo of Anti-Rabies').click();
  await checkDrawer(page, 'Sticker photo: Miso — Anti-Rabies', 'sticker photo');
  await page.keyboard.press('Escape');
  await button(page, 'Edit Anti-Rabies').click();
  await checkDrawer(page, 'Edit Vaccine');
  await page.keyboard.press('Escape');

  await section(page, 'Meds').click();
  await button(page, 'Delete Amox').click();
  await check(page, 'med delete confirmation');
  await button(page, 'Cancel delete of Amox').click();

  await section(page, 'Passport').click();
  await button(page, 'Delete Miso').click();
  await check(page, 'pet delete confirmation');
  await button(page, 'Cancel deleting Miso').click();

  for (const tab of ['Med', 'Vaccine', 'Weight'] as const) {
    await openLog(page, tab);
    await checkDrawer(page, 'Quick-Add Clipboard', `Quick-Add, ${tab}`);
    await page.keyboard.press('Escape');
  }

  await button(page, 'Open settings').click();
  await checkDrawer(page, 'Booklet settings');
  await button(dialog(page, 'Booklet settings'), 'Clear all pets & data').click();
  await checkDrawer(page, 'Booklet settings', 'settings, clear confirmation');
  await page.keyboard.press('Escape');

  await button(page, 'Vet Sheet').click();
  await checkDrawer(page, 'Vet and sitter summary');
  await page.keyboard.press('Escape');
});
