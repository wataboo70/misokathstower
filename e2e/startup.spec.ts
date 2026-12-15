import { expect, test } from '@playwright/test';

test('fresh page opens directly on name entry without login or room UI', async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(baseURL ?? '/');

  await expect(page.getByRole('heading', { name: 'Miso Katsu Tower Battle' })).toBeVisible();
  for (let index = 1; index <= 4; index += 1) {
    await expect(page.getByLabel(`Player ${index} name`)).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Start match' })).toBeVisible();
  await expect(page.getByText(/log ?in|sign ?in|room/i)).toHaveCount(0);

  await context.close();
});

test('whitespace-only name keeps start disabled and stays on setup', async ({ page }) => {
  await page.goto('/');

  for (let index = 1; index <= 4; index += 1) {
    await page.getByLabel(`Player ${index} name`).fill(index === 2 ? ' \t ' : 'Player');
  }

  await expect(page.getByRole('button', { name: 'Start match' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Miso Katsu Tower Battle' })).toBeVisible();
});
