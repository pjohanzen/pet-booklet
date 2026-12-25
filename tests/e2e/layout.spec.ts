import {
  addDueVaccine, addMed, addPet, button, dialog, expect, fillPet, openLog, petTab, section, test,
} from './fixtures';
import type { Page } from '@playwright/test';

const LONG_NAME = 'Bartholomew Supercalifragilisticexpialidocious-Whiskerton of Northampton';
const LONG_ALLERGIES = 'Hydroxypropylmethylcellulose, Polyoxyethylenesorbitanmonooleate, Chicken';
const WIDTHS = [390, 768, 1440];

/** Page-level horizontal scroll, and anything sticking out past the right edge unclipped. */
async function expectNoSideways(page: Page, where: string) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push(`page scrollWidth ${root.scrollWidth} > ${root.clientWidth}`);
    const clipped = (el: Element) => {
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        if (parent === document.body || parent === root) return false;
        if (getComputedStyle(parent).overflowX !== 'visible') return true;
      }
      return false;
    };
    for (const el of document.body.querySelectorAll('*')) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      if ((rect.right > root.clientWidth + 1 || rect.left < -1) && !clipped(el)) {
        found.push(`${el.tagName.toLowerCase()}.${el.className} spans ${Math.round(rect.left)}..${Math.round(rect.right)}`);
      }
    }
    return found.slice(0, 10);
  });
  expect.soft(problems, where).toEqual([]);
}

/** The section change fades the old page out first; check the new one once it is in place. */
async function settled(page: Page) {
  await expect
    .poll(() =>
      page.locator('.booklet-main-card').evaluate((card) => {
        const pages = [...card.children].map((el) => getComputedStyle(el).opacity);
        return pages.join(',');
      })
    )
    .toBe('1');
}

async function waitForSection(page: Page, name: string, allPets: boolean) {
  if (name === 'Today') {
    await expect(page.locator('section.pet-section')).toHaveCount(allPets ? 2 : 0);
    if (!allPets) await expect(page.getByRole('heading', { name: /^[A-Z]{3} · \d{1,2} [A-Z]{3} \d{4}$/ })).toBeVisible();
  } else if (name === 'Vaccines') {
    await expect(page.getByRole('heading', { name: 'Vaccination Booklet' })).toBeVisible();
  } else if (name === 'Meds') {
    await expect(page.getByRole('heading', { name: 'Medications & Preventatives' })).toBeVisible();
  } else if (name === 'Weight') {
    await expect(page.getByRole('heading', { name: /^Weight Chart/ }).first()).toBeVisible();
  } else if (name === 'Passport') {
    await expect(page.getByRole('heading', { name: 'Pet passport & profile' })).toBeVisible();
  }
  await settled(page);
}

async function everySection(page: Page, label: string, allPets: boolean) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of ['Today', 'Vaccines', 'Meds', 'Weight', 'Passport']) {
      await section(page, name).click();
      await expect(section(page, name)).toHaveAttribute('aria-current', 'page');
      await waitForSection(page, name, allPets);
      await expectNoSideways(page, `${label}, ${name}, ${width}px`);
    }
  }
}

test('14: nothing scrolls sideways at 390, 768 and 1440, even with long names', async ({ page }) => {
  await page.goto('/');
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    await expectNoSideways(page, `empty state, ${width}px`);
  }

  await button(page, 'Register First Pet').click();
  await fillPet(page, LONG_NAME, { allergies: LONG_ALLERGIES, companion: true });
  await addPet(page, 'Biscuit', { species: 'Dog', allergies: LONG_ALLERGIES });
  await petTab(page, LONG_NAME).click();
  await addMed(page, 'Amoxicillin trihydrate oral suspension, refrigerated; shake well before use');
  await addDueVaccine(page, 'Feline rhinotracheitis-calicivirus-panleukopenia booster', '2026-05-01');
  for (const kg of ['4', '4.5']) {
    const drawer = await openLog(page, 'Weight');
    await drawer.getByLabel('Weight (kg) *').fill(kg);
    await button(drawer, 'Log Weight').click();
    await expect(drawer).toBeHidden();
  }

  await everySection(page, 'one pet', false);
  await petTab(page, 'All Pets').click();
  await expect(petTab(page, 'All Pets')).toHaveAttribute('aria-current', 'true');
  await everySection(page, 'all pets', true);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    await button(page, 'Vet Sheet').click();
    const sheet = dialog(page, 'Vet and sitter summary');
    await expect(sheet).toBeVisible();
    await expectNoSideways(page, `vet sheet, ${width}px`);
    await button(sheet, 'Close summary').click();
    await expect(sheet).toBeHidden();
  }
});
