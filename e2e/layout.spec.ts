import { expect, test, type Page } from '@playwright/test';

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };
const PLACEMENT_BUTTONS = ['Left', 'Rotate', 'Right', 'Drop'];

async function startMatch(page: Page): Promise<void> {
  await page.goto('/');
  for (const [index, name] of ['Alice', 'Bob', 'Carol', 'Dave'].entries()) {
    await page.getByLabel(`Player ${index + 1} name`).fill(name);
  }
  await page.getByRole('button', { name: 'Start match' }).click();
}

test.describe('layout', () => {
  test('score region and all placement buttons are visible at 1280x800', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await startMatch(page);

    await expect(page.getByRole('region', { name: 'Game status' })).toBeVisible();
    for (const label of PLACEMENT_BUTTONS) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
  });

  test('canvas and controls are visible at 390x844 without horizontal overflow', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await startMatch(page);

    await expect(page.getByRole('img', { name: '味噌カツタワーの描画領域' })).toBeVisible();
    for (const label of PLACEMENT_BUTTONS) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }

    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
});
