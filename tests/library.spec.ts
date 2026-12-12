import { test, expect } from '@playwright/test';

test('the library lists every card and searches by name', async ({ page }) => {
  await page.goto('/cards');
  await expect(page.getByTestId('result-count')).toHaveText('546 cards');
  const search = page.getByLabel('Search cards by name');

  await search.fill('mars u');
  await expect(page.getByTestId('result-count')).toHaveText('1 of 546 cards');
  await expect(page.getByRole('button', { name: /Mars University/ })).toBeVisible();

  // Case, hyphens and spaces do not matter.
  await search.fill('SELF REPLICATING');
  await expect(page.getByRole('button', { name: /Self-replicating Robots/ })).toBeVisible();
  await search.fill('selfreplicating');
  await expect(page.getByRole('button', { name: /Self-replicating Robots/ })).toBeVisible();

  // Names that start with the query come first.
  await search.fill('bird');
  await expect(page.getByRole('listitem').first()).toContainText('Birds');

  await search.fill('zzzz');
  await expect(page.getByText('No card name matches')).toBeVisible();
});

test('a card opens in full beside the list', async ({ page }) => {
  await page.goto('/cards');
  await page.getByLabel('Search cards by name').fill('birds');
  await page.getByRole('button', { name: /^Birds/ }).click();
  const card = page.getByRole('article', { name: 'Birds' });
  await expect(card).toContainText('13% oxygen');
  await expect(card).toContainText('1 VP');
  await expect(card).toContainText('Action: Add an animal to this card.');
  await expect(page).toHaveURL(/card=Birds/);

  // The link opens the same card after a reload.
  await page.reload();
  await expect(page.getByRole('article', { name: 'Birds' })).toBeVisible();
});

test('effects and actions keep their words', async ({ page }) => {
  await page.goto('/cards?card=' + encodeURIComponent('Arctic Algae'));
  await expect(page.getByRole('article', { name: 'Arctic Algae' })).toContainText('Effect: When anyone places an ocean tile, gain 2 plants.');
  await page.goto('/cards?card=Ecoline');
  await expect(page.getByRole('article', { name: 'Ecoline' })).toContainText('You may always pay 7 plants');
});
