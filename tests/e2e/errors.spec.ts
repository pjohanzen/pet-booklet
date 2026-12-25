import { button, expect, test } from './fixtures';

test.describe('with IndexedDB blocked', () => {
  // The failure itself is logged by the browser, Dexie and React. Anything else still fails.
  // (An array option is passed as [value, options], or Playwright reads it as that pair.)
  test.use({
    allowedErrors: [
      [
        /^console error: .*(indexedDB|IndexedDB|blocked by test|DatabaseClosedError|OpenFailedError|MissingAPIError)/,
        /^console error: The above error occurred in/,
        /^page error: .*(indexedDB|IndexedDB|blocked by test)/,
      ],
      { scope: 'test' },
    ],
  });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = function () {
        throw new DOMException('IndexedDB blocked by test', 'SecurityError');
      };
    });
  });

  test('18: the themed error page shows instead of a blank page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    await expect(page.locator('main.error-page .sheet-card')).toBeVisible();
    await expect(button(page, 'Reload')).toBeVisible();
    await expect(button(page, 'Export backup')).toBeVisible();

    const downloads: string[] = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    await button(page, 'Export backup').click();
    await expect(page.getByRole('alert').filter({ hasText: "A backup couldn't be made" })).toBeVisible();
    expect(downloads).toEqual([]);

    await button(page, 'Reload').click();
    await page.waitForLoadState('load');
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  });
});
