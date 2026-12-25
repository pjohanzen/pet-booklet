import { addFirstPet, button, dumpDb, expect, section, test } from './fixtures';
import type { Page } from '@playwright/test';

async function logWeight(page: Page, value: string, date: string, unit = 'kg') {
  const form = page.locator('.weight-inline-form');
  await form.getByLabel(`WEIGHT (${unit})`).fill(value);
  await form.getByLabel('DATE').fill(date);
  await button(form, 'Log Weight').click();
  await expect(form.getByLabel(`WEIGHT (${unit})`)).toHaveValue('');
}

/** X positions of every plotted point, in the SVG's 600-wide user space. */
async function chartXs(page: Page) {
  const xs = await page
    .locator('.weight-svg circle.weight-svg__node, .weight-svg circle.weight-svg__active-dot')
    .evaluateAll((nodes) =>
      nodes.map((node) => Number(node.getAttribute('cx'))).sort((a, b) => a - b)
    );
  return xs;
}

test('8: weigh-ins, units, and scrubbing the chart', async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00+08:00'));
  await addFirstPet(page, 'Miso');
  await section(page, 'Weight').click();
  await expect(page.getByText('No weigh-ins recorded yet')).toBeVisible();

  await logWeight(page, '4', '2026-04-01');
  await expect(page.getByText('4.00 kg on 1 Apr 2026')).toBeVisible();
  await expect(page.getByText('A second weigh-in draws the trend line.')).toBeVisible();
  await logWeight(page, '4.5', '2026-05-01');
  await logWeight(page, '4.25', '2026-06-01');

  const slider = page.getByRole('slider', { name: 'Weigh-in shown on the weight chart' });
  const delta = page.locator('.weight-readout__delta');
  await expect(slider).toHaveAttribute('aria-valuenow', '3');
  await expect(delta).toHaveText('-0.25 kg since 1 May 2026');

  const svg = slider.locator('svg');
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  const y = box.y + box.height / 2;
  const left = box.x + box.width * 0.1;
  const middle = box.x + box.width * 0.53;
  const right = box.x + box.width * 0.95;
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, x?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: x === undefined ? [] : [{ x, y }],
      });
    await touch('touchStart', right);
    await touch('touchMove', middle);
    await expect(slider).toHaveAttribute('aria-valuenow', '2');
    await touch('touchMove', left);
    await expect(slider).toHaveAttribute('aria-valuenow', '1');
    await touch('touchEnd');
  } else {
    await page.mouse.move(middle, y);
    await expect(slider).toHaveAttribute('aria-valuenow', '2');
    await page.mouse.move(left, y);
    await expect(slider).toHaveAttribute('aria-valuenow', '1');
  }
  await expect(delta).toHaveText('Baseline weigh-in');

  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(delta).toHaveText('+0.50 kg since 1 Apr 2026');
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '3');
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuenow', '2');
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '1 Apr 2026, 4.00 kg');

  await button(page, 'Switch weight unit (currently kg)').click();
  await expect(slider).toHaveAttribute('aria-valuetext', '1 Apr 2026, 8.82 lb');
  await expect(page.getByText('3 ENTRIES (lb)')).toBeVisible();
  await logWeight(page, '11', '2026-06-10', 'lb');
  await expect(delta).toHaveText('+1.63 lb since 1 Jun 2026');
  const { weight_logs } = await dumpDb(page);
  expect(weight_logs.find((w) => w.recorded_at === '2026-06-10')!.weight_kg).toBe(4.9895);
});

test('8b: chart x positions follow elapsed days rather than equal spacing', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00+08:00'));
  await addFirstPet(page, 'Miso');
  await section(page, 'Weight').click();
  await logWeight(page, '4.00', '2026-01-01');
  await logWeight(page, '4.10', '2026-01-02');
  await logWeight(page, '4.20', '2026-02-01');

  const points = page.locator('.weight-svg circle.weight-svg__node, .weight-svg circle.weight-svg__active-dot');
  await expect(points).toHaveCount(3);
  const xs = await chartXs(page);
  const oneDayGap = xs[1] - xs[0];
  const thirtyDayGap = xs[2] - xs[1];
  // 1 Jan -> 2 Jan is 1 day; 2 Jan -> 1 Feb is 30 days.
  expect(oneDayGap).toBeGreaterThan(0);
  expect(thirtyDayGap / oneDayGap).toBeCloseTo(30, 2);
  expect(oneDayGap / (xs[2] - xs[0])).toBeCloseTo(1 / 31, 3);
});

test('8c: same-day weigh-ins fall back to even spacing instead of collapsing', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00+08:00'));
  await addFirstPet(page, 'Miso');
  await section(page, 'Weight').click();
  await logWeight(page, '4.00', '2026-06-10');
  await logWeight(page, '4.10', '2026-06-10');
  await logWeight(page, '4.20', '2026-06-10');

  const points = page.locator('.weight-svg circle.weight-svg__node, .weight-svg circle.weight-svg__active-dot');
  await expect(points).toHaveCount(3);
  const xs = await chartXs(page);
  expect(xs.every((x) => Number.isFinite(x))).toBe(true);
  expect(xs[1] - xs[0]).toBeGreaterThan(0);
  expect(xs[2] - xs[1]).toBeCloseTo(xs[1] - xs[0], 1);
  expect((xs[1] - xs[0]) / (xs[2] - xs[0])).toBeCloseTo(0.5, 2);
});

test('8d: long weight histories paginate at 40 rows and keep dense chart dots small', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00+08:00'));
  await addFirstPet(page, 'Miso');
  await section(page, 'Weight').click();

  for (let i = 0; i < 45; i += 1) {
    const date = new Date(Date.UTC(2026, 3, 1 + i)).toISOString().slice(0, 10);
    await logWeight(page, (4 + i * 0.01).toFixed(2), date);
  }

  const rows = page.locator('.weight-ledger-table tbody tr');
  await expect(rows).toHaveCount(40);
  const showAll = button(page, 'Show all 45 weigh-ins');
  await expect(showAll).toBeVisible();
  await expect(showAll).toHaveClass(/btn-paper/);
  await expect(page.getByRole('cell', { name: '1 Apr 2026', exact: true })).toHaveCount(0);

  await showAll.click();
  await expect(rows).toHaveCount(45);
  await expect(page.getByRole('cell', { name: '1 Apr 2026', exact: true })).toBeVisible();
  const showRecent = button(page, 'Show recent 40');
  await expect(showRecent).toBeVisible();
  await showRecent.click();
  await expect(rows).toHaveCount(40);

  // Past 40 points the inactive circles become subtle r=2 dots.
  await expect(page.locator('.weight-svg__node').first()).toHaveAttribute('r', '2');
  await expect(page.locator('.weight-svg__node').first()).toHaveAttribute('data-dense', 'true');
  await expect(page.locator('.weight-svg__active-dot')).toHaveAttribute('r', '5.5');
  await expect(page.locator('.weight-svg__active-halo')).toHaveCount(1);
});
