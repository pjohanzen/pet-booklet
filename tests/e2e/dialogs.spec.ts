import {
  addFirstPet, addMed, addPet, button, dialog, expect, openLog, pngFile, section, test,
} from './fixtures';
import type { Locator, Page } from '@playwright/test';

/** Tab and Shift+Tab, past both ends, never leave the drawer. */
async function expectTrapped(page: Page, drawer: Locator) {
  await expect(drawer).toBeVisible();
  const inside = () => drawer.evaluate((el) => el.contains(document.activeElement));
  await expect.poll(inside).toBe(true);
  const count = await drawer.evaluate(
    (el) =>
      [...el.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((e) => e.getClientRects().length > 0).length
  );
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i <= count; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inside(), `after Tab ${i + 1} of ${count + 1}`).toBe(true);
  }
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), `after Shift+Tab ${i + 1}`).toBe(true);
  }
}

/** The page behind scrolls again with the wheel or a swipe. */
async function expectPageScrolls(page: Page) {
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden');
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  await page.mouse.move(20, 300);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** Opens with `opener`, checks the trap, closes with Escape, checks focus and scroll. */
async function checkDrawer(page: Page, opener: Locator, name: string | RegExp) {
  await opener.focus();
  await opener.press('Enter');
  const drawer = dialog(page, name);
  await expectTrapped(page, drawer);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe('hidden');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused();
  await expectPageScrolls(page);
}

test.beforeEach(async ({ page }) => {
  // Short enough that the booklet is taller than the window.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 560 });
});

test('16: every drawer traps Tab, closes on Escape and hands focus and scroll back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Register First Pet' }).focus();
  await page.keyboard.press('Enter');
  await expectTrapped(page, dialog(page, 'Add pet'));
  await page.keyboard.press('Escape');
  await expect(dialog(page, 'Add pet')).toBeHidden();
  await expect(button(page, 'Register First Pet')).toBeFocused();

  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });
  await addMed(page, 'Amox');
  const drawer = await openLog(page, 'Vaccine');
  await drawer.getByLabel('Vaccine Name *').fill('Anti-Rabies');
  await drawer.locator('input[type="file"]').setInputFiles(await pngFile(page, 300, 200));
  await button(drawer, 'Save Vaccine').click();
  await expect(drawer).toBeHidden();

  await checkDrawer(page, button(page, 'Log'), 'Quick-Add Clipboard');
  await checkDrawer(page, page.getByRole('navigation', { name: 'Pets', exact: true }).getByRole('button', { name: 'Add pet', exact: true }), 'Add pet');
  await checkDrawer(page, button(page, 'Open settings'), 'Booklet settings');
  await checkDrawer(page, button(page, 'Vet Sheet'), 'Vet and sitter summary');

  await section(page, 'Vaccines').click();
  await checkDrawer(page, button(page, 'Edit Anti-Rabies for Miso'), 'Edit Vaccine');
  await checkDrawer(page, button(page, 'View sticker photo of Anti-Rabies for Miso'), /^Sticker photo: (Miso — )?Anti-Rabies$/);
  await section(page, 'Meds').click();
  await checkDrawer(page, button(page, 'Edit Amox for Miso'), 'Edit Medication');
});

test('16b: Escape from Add pet opened inside the clipboard returns to the Log button', async ({ page }) => {
  await addFirstPet(page, 'Miso');
  await addPet(page, 'Biscuit', { species: 'Dog' });
  const log = button(page, 'Log');
  await log.focus();
  await log.press('Enter');
  const clipboard = dialog(page, 'Quick-Add Clipboard');
  await expect(clipboard).toBeVisible();
  await button(clipboard.getByRole('group', { name: 'What to add' }), 'Pet').press('Enter');
  const addPetDrawer = dialog(page, 'Add pet');
  await expectTrapped(page, addPetDrawer);
  await expect(clipboard).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(addPetDrawer).toBeHidden();
  await expect(log).toBeFocused();
  await expectPageScrolls(page);
});
