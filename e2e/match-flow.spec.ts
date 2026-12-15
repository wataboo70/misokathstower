import { expect, test, type Locator, type Page } from '@playwright/test';

const PLAYER_NAMES = ['Aki', 'Ben', 'Chika', 'Dai'] as const;

type Outcome = 'success' | 'collapse';

/** Test-only hook exposed by the controller when the app runs in Vite test mode. */
interface TestOutcomeHook {
  emitOutcome: (outcome: Outcome) => boolean;
}

async function startMatch(page: Page): Promise<void> {
  await page.goto('/');
  for (const [index, name] of PLAYER_NAMES.entries()) {
    await page.getByLabel(`Player ${index + 1} name`).fill(name);
  }
  await page.getByRole('button', { name: 'Start match' }).click();
}

function statusRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Game status' });
}

function playerRows(page: Page): Locator {
  return statusRegion(page).locator('ol > li');
}

function dropButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Drop', exact: true });
}

/** Waits until the given player index holds the turn and the item can be dropped. */
async function waitForTurn(page: Page, playerIndex: number): Promise<void> {
  await expect(playerRows(page).nth(playerIndex)).toHaveAttribute('aria-current', 'true');
  await expect(dropButton(page)).toBeEnabled();
}

/** Reads the point value of the item offered for the current turn. */
async function currentItemPoints(page: Page): Promise<number> {
  const text = await statusRegion(page).getByText(/^Item: /).textContent();
  const match = /\((\d+)\u70b9\)/.exec(text ?? '');
  if (match === null) {
    throw new Error(`Item points not found in: ${text ?? '(empty)'}`);
  }
  return Number(match[1]);
}

/** Drops the current item, then resolves the outcome through the test hook. */
async function resolveTurn(page: Page, outcome: Outcome): Promise<void> {
  await dropButton(page).click();
  await expect(dropButton(page)).toBeDisabled();
  const accepted = await page.evaluate(
    (kind) => (window as unknown as { __mkttTest?: TestOutcomeHook }).__mkttTest?.emitOutcome(kind) ?? false,
    outcome,
  );
  expect(accepted).toBe(true);
}

async function scoreText(page: Page, playerIndex: number): Promise<string> {
  return (await playerRows(page).nth(playerIndex).textContent()) ?? '';
}

test.describe('match flow', () => {
  test('enters four names and moves from setup to playing', async ({ page }) => {
    await page.goto('/');

    const startButton = page.getByRole('button', { name: 'Start match' });
    await expect(startButton).toBeDisabled();

    for (const [index, name] of PLAYER_NAMES.entries()) {
      await page.getByLabel(`Player ${index + 1} name`).fill(name);
    }

    await expect(startButton).toBeEnabled();
    await startButton.click();

    // Playing phase: the score region lists all four players in fixed order.
    const status = page.getByRole('region', { name: 'Game status' });
    const players = status.locator('ol > li');
    await expect(players).toHaveCount(PLAYER_NAMES.length);
    for (const [index, name] of PLAYER_NAMES.entries()) {
      await expect(players.nth(index)).toContainText(name);
    }

    // The first player holds the turn and the placement controls are usable.
    await expect(players.nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('button', { name: 'Drop' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Start match' })).toHaveCount(0);
  });

  test('cycles turn order through all four players', async ({ page }) => {
    await startMatch(page);

    for (let turn = 0; turn < PLAYER_NAMES.length * 2; turn += 1) {
      const playerIndex = turn % PLAYER_NAMES.length;
      await waitForTurn(page, playerIndex);
      await resolveTurn(page, 'success');
    }
  });

  test('rejects stale and duplicate outcomes', async ({ page }) => {
    await startMatch(page);
    await waitForTurn(page, 0);

    // Before the item is dropped, no turn is resolving, so the outcome is stale.
    const beforeDrop = await page.evaluate(() =>
      (window as unknown as { __mkttTest?: TestOutcomeHook }).__mkttTest?.emitOutcome('success'),
    );
    expect(beforeDrop).toBe(false);
    await expect(playerRows(page).nth(0)).toContainText('0点');

    const akiPoints = await currentItemPoints(page);
    await resolveTurn(page, 'success');
    await expect(playerRows(page).nth(0)).toContainText(`${akiPoints}点`);
    const akiScore = await scoreText(page, 0);

    // A second outcome for the same turn is a duplicate and must not change scores.
    const duplicate = await page.evaluate(() =>
      (window as unknown as { __mkttTest?: TestOutcomeHook }).__mkttTest?.emitOutcome('collapse'),
    );
    expect(duplicate).toBe(false);
    await expect(page.getByText('Collapse: 0 / 3')).toBeVisible();
    expect(await scoreText(page, 0)).toBe(akiScore);

    // Ben's turn starts fresh: an outcome before his drop is stale again.
    await waitForTurn(page, 1);
    const ben = await page.evaluate(() =>
      (window as unknown as { __mkttTest?: TestOutcomeHook }).__mkttTest?.emitOutcome('success'),
    );
    expect(ben).toBe(false);
    await expect(playerRows(page).nth(1)).toContainText('0点');
  });

  test('drives successful placements, resets, and penalized ranking', async ({ page }) => {
    await startMatch(page);

    // Turn 1: Aki places successfully.
    await waitForTurn(page, 0);
    const akiPoints = await currentItemPoints(page);
    await resolveTurn(page, 'success');
    await expect(playerRows(page).nth(0)).toContainText(`${akiPoints}点`);

    // Turn 2: Ben collapses. The first reset follows.
    await waitForTurn(page, 1);
    await resolveTurn(page, 'collapse');
    await expect(statusRegion(page)).toContainText('Collapse: 1 / 3');
    await expect(playerRows(page).nth(1)).toContainText('-5点');

    // Turn 3: Chika collapses. The second reset follows.
    await waitForTurn(page, 2);
    await resolveTurn(page, 'collapse');
    await expect(statusRegion(page)).toContainText('Collapse: 2 / 3');
    await expect(playerRows(page).nth(2)).toContainText('-5点');

    // Turn 4: Dai places successfully.
    await waitForTurn(page, 3);
    const daiPoints = await currentItemPoints(page);
    await resolveTurn(page, 'success');
    await expect(playerRows(page).nth(3)).toContainText(`${daiPoints}点`);

    // Turn 5: Aki collapses for the third time, which ends the match.
    await waitForTurn(page, 0);
    await resolveTurn(page, 'collapse');

    const results = page.locator('section[aria-labelledby="result-screen-title"]');
    await expect(results.getByRole('heading', { name: 'Final results' })).toBeVisible();

    // Expected scores: Aki = points - 5, Ben = -5, Chika = -5, Dai = points.
    const expected = new Map<string, number>([
      ['Aki', akiPoints - 5],
      ['Ben', -5],
      ['Chika', -5],
      ['Dai', daiPoints],
    ]);
    const rows = results.locator('ol > li');
    await expect(rows).toHaveCount(PLAYER_NAMES.length);

    const rowScores: number[] = [];
    for (let index = 0; index < PLAYER_NAMES.length; index += 1) {
      const text = (await rows.nth(index).textContent()) ?? '';
      const name = PLAYER_NAMES.find((candidate) => text.includes(candidate));
      if (name === undefined) throw new Error(`Unknown row: ${text}`);
      const scoreMatch = /(-?\d+)\u70b9/.exec(text);
      expect(Number(scoreMatch?.[1])).toBe(expected.get(name));
      rowScores.push(Number(scoreMatch?.[1]));
    }
    // Rows are ordered by descending score, so the penalized players come last.
    expect([...rowScores].sort((a, b) => b - a)).toEqual(rowScores);
  });
});
