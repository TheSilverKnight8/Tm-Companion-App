import { test, expect } from '@playwright/test';

test('setup choices are kept on the device', async ({ page }) => {
  await page.goto('/setup');
  await page.getByRole('switch', { name: 'Venus Next' }).click();
  await page.getByRole('switch', { name: 'Corporate Era' }).click();
  await page.getByRole('switch', { name: 'Draft variant' }).click();
  await page.getByRole('radio', { name: 'Hellas' }).click();
  await page.getByLabel('Name of player 2').fill('Sam');

  await page.reload();
  await expect(page.getByRole('switch', { name: 'Venus Next' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Corporate Era' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: 'Draft variant' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Hellas' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Name of player 2')).toHaveValue('Sam');
});

test('one to five players, with one "you" and one first player', async ({ page }) => {
  await page.goto('/setup');
  const rows = page.getByTestId('player-row');
  await expect(rows).toHaveCount(2);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Add player' }).click();
  await expect(rows).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Add player' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Player 3 is you' }).click();
  await expect(page.getByRole('button', { name: 'Player 3 is you' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Player 1 is you' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Player 4 goes first' }).click();
  await expect(page.getByRole('button', { name: 'Player 1 goes first' })).toHaveAttribute('aria-pressed', 'false');

  // Seating order: move Player 4 up one seat.
  await page.getByRole('button', { name: 'Move Player 4 up' }).click();
  await expect(rows.nth(2).getByRole('textbox')).toHaveValue('Player 4');

  // Down to one player: a solo game.
  for (const n of [5, 4, 3, 2]) await page.getByRole('button', { name: `Remove Player ${n}` }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByText('solo game')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Player 1' })).toBeDisabled();
});

test('player colors stay different from each other', async ({ page }) => {
  await page.goto('/setup');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Add player' }).click();
  const swatch = page.getByRole('button', { name: /^Player 1: color/ });
  for (let i = 0; i < 4; i++) {
    await swatch.click();
    const colors = await page.getByRole('button', { name: /: color / }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.replace(/.*color (\w+).*/, '$1')));
    expect(new Set(colors).size).toBe(colors.length);
  }
});
