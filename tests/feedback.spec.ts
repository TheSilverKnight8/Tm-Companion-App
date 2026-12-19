import { test, expect } from '@playwright/test';
import { column, config, openActions, seed, stock } from './helpers';

// The first round of Caleb's playtest feedback (docs/decisions.md).

test('the corporation first action comes up on its own; the menu is the agreed list', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), [
    { t: 'corp', p: 0, card: 'Tharsis Republic', kept: 0 },
    { t: 'corp', p: 1, card: 'Ecoline', kept: 0 },
  ]);
  await page.goto('/resources');
  await column(page, 'Ann').click();
  const sheet = page.getByRole('dialog', { name: 'Record an action' });
  await expect(sheet.getByRole('heading')).toContainText('First action');
  await expect(sheet).toContainText('Place a city tile');
  await sheet.getByRole('button', { name: 'Record first action' }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('place a city');
  await page.locator('[role=dialog] g[role=button][data-space]').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Afterwards the menu: Caleb's list, without Draw, Discard or First action.
  await openActions(page, 'Ann');
  await expect(sheet.getByRole('heading')).toContainText('What did they do?');
  for (const name of [/^Play a card/, /^Card action/, /^Standard project/, /^\d+ plants → greenery/, /^8 heat → temperature/, /^Milestone/, /^Award/, /^Pass/, /^Adjust/]) {
    await expect(sheet.getByRole('button', { name })).toBeVisible();
  }
  for (const name of ['Draw cards', 'Discard cards', 'First action']) await expect(sheet.getByRole('button', { name: new RegExp(`^${name}`) })).toHaveCount(0);
  // The phone's player sees the top idea at the top of the menu.
  await expect(sheet.getByRole('link', { name: /^Top idea/ })).toBeVisible();
});

test('card lists leave out the cards of expansions that are off', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben'], { modules: { promo: true } }), [
    { t: 'corp', p: 0, card: 'Ecoline', kept: 0 },
    { t: 'corp', p: 1, card: 'CrediCor', kept: 0 },
  ]);
  await page.goto('/resources');
  await openActions(page, 'Ben');
  await page.getByRole('dialog').getByRole('button', { name: /^Play a card/ }).click();
  const search = page.getByLabel('Search cards by name');
  await search.fill('Dirigibles');
  await expect(page.getByRole('dialog')).toContainText('No card matches');
  // From the Colonies box, but no colonies or trading in it: it stays.
  await search.fill('Titan Shuttles');
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Titan Shuttles/ })).toBeVisible();
  await search.fill('Supercapacitors');
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Supercapacitors/ })).toBeVisible();
});

test('two copies of a card keep their own floaters and action; Adjust starts with card resources', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben'], { modules: { promo: true } }), [
    { t: 'corp', p: 0, card: 'CrediCor', kept: 0 },
    { t: 'corp', p: 1, card: 'Ecoline', kept: 0 },
    { t: 'play', p: 0, card: 'Weather Balloons', choices: [['Adapted Lichen']] },
    { t: 'play', p: 0, card: 'Weather Balloons', choices: [['Birds']] },
  ]);
  await page.goto('/resources');
  await openActions(page, 'Ann');
  const sheet = page.getByRole('dialog', { name: 'Record an action' });
  await sheet.getByRole('button', { name: /^Card action/ }).click();
  await expect(sheet.getByRole('button', { name: /^Weather Balloons \(2\)/ })).toBeVisible();
  await sheet.getByRole('button', { name: /^Weather Balloons \(2\)/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Add 1 floater here/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await openActions(page, 'Ann');
  await sheet.getByRole('button', { name: /^Card action/ }).click();
  await expect(sheet.getByRole('button', { name: /^Weather Balloons \(2\)/ })).toContainText('used this generation · 1 floater');
  const first = sheet.getByRole('button', { name: /^Weather Balloons/ }).first();
  await expect(first).toContainText('0 floater');
  await expect(first).not.toContainText('used');

  await sheet.getByRole('button', { name: 'Back to actions' }).click();
  await sheet.getByRole('button', { name: /^Adjust/ }).click();
  const heading = sheet.getByRole('heading', { name: 'Resources on cards' });
  await expect(heading).toBeInViewport();
  await sheet.getByRole('button', { name: 'Weather Balloons resources change: more' }).click();
  await sheet.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('link', { name: 'Cards' }).click();
  await page.getByRole('tab', { name: /In play/ }).click();
  await expect(page.getByRole('button', { name: /^Weather Balloons \(2\)/ })).toContainText('1 floater');
  await expect(page.getByRole('button', { name: /^Weather Balloons Active/ })).toContainText('1 floater');
});

test('the top idea on your turn leads to the Strategy screen', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), [
    { t: 'corp', p: 0, card: 'Ecoline', kept: 0 },
    { t: 'corp', p: 1, card: 'CrediCor', kept: 0 },
  ]);
  await page.goto('/resources');
  await expect(page.getByRole('complementary', { name: 'Strategy for you' })).toHaveCount(0);
  await page.getByTestId('phase-bar').getByRole('link', { name: /^Top idea/ }).click();
  await page.waitForURL('**/strategy');
  await expect(page.getByRole('region', { name: 'Win con' })).toContainText('Plants and greeneries');
  // Another player's suggestions.
  await page.getByRole('radio', { name: 'Ben' }).click();
  await expect(page.getByRole('main')).toContainText('Suggestions for Ben');
});

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('the strategy sits beside the players', async ({ page }) => {
    await seed(page, config(['Ann', 'Ben']), [
      { t: 'corp', p: 0, card: 'Ecoline', kept: 0 },
      { t: 'corp', p: 1, card: 'CrediCor', kept: 0 },
    ]);
    await page.goto('/resources');
    const side = page.getByRole('complementary', { name: 'Strategy for you' });
    await expect(side).toBeVisible();
    await expect(side.getByRole('region', { name: 'Win con' })).toContainText('Plants and greeneries');
    await expect(side.getByRole('region', { name: 'Suggested moves' }).getByRole('listitem').first()).toBeVisible();
    await expect(column(page, 'Ben')).toBeInViewport();
  });
});

test('Supercapacitors asks how much energy turns into heat', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben'], { modules: { promo: true } }), [
    { t: 'corp', p: 0, card: 'CrediCor', kept: 0 },
    { t: 'corp', p: 1, card: 'Ecoline', kept: 0 },
    { t: 'play', p: 0, card: 'Supercapacitors' },
    { t: 'adjust', p: 0, changes: { res: { energy: 4 } } },
    { t: 'pass', p: 0 },
    { t: 'pass', p: 1 },
  ]);
  await page.goto('/resources');
  await page.getByTestId('phase-bar').getByRole('button', { name: 'Production' }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('Supercapacitors');
  // Turn 1 of Ann's 4 energy into heat; she keeps 3.
  await page.getByRole('dialog').getByRole('button', { name: '1', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await stock(page, 'Ann', 'energy')).toBe(3);
  expect(await stock(page, 'Ann', 'heat')).toBe(1);
});
