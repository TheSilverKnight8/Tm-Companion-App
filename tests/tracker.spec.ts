import { test, expect } from '@playwright/test';
import { column, config, noOverflow, openActions, pickCard, seed, stock, tr } from './helpers';

// The tracker: starting a game, recording actions, the app's questions, undo, saving,
// the research and production phases, solo setup, final scoring and the strategizer.

const twoCorps = [
  { t: 'corp', p: 0, card: 'Ecoline', kept: 0 },
  { t: 'corp', p: 1, card: 'CrediCor', kept: 0 },
];

test('a game starts from the setup; an action is recorded, undone, and kept after a reload', async ({ page }) => {
  await page.goto('/setup');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL('**/resources');
  await expect(page.getByTestId('phase-bar')).toContainText('Setup');

  await page.getByRole('button', { name: 'Player 1: corporation' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Corporation/ }).click();
  await pickCard(page, 'Ecoline');
  await page.getByRole('dialog').getByRole('button', { name: '0', exact: true }).click();
  await expect(column(page, 'Player 1')).toContainText('Ecoline');
  expect(await stock(page, 'Player 1', 'megacredits')).toBe(36);
  expect(await stock(page, 'Player 1', 'plants')).toBe(3);

  await page.getByRole('button', { name: 'Player 2: corporation' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Corporation/ }).click();
  await pickCard(page, 'CrediCor');
  await page.getByRole('dialog').getByRole('button', { name: '2', exact: true }).click();
  expect(await stock(page, 'Player 2', 'megacredits')).toBe(57 - 6);
  // Player 1 is the phone's player and goes first: the bar says so and offers the top idea.
  await expect(page.getByTestId('phase-bar')).toContainText('Your turn');
  await expect(page.getByTestId('phase-bar').getByRole('link', { name: /^Top idea/ })).toBeVisible();

  // A standard project that places a tile: the map comes up with the legal spaces outlined.
  await openActions(page, 'Player 1');
  await page.getByRole('dialog').getByRole('button', { name: /^Standard project/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Greenery/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('place a greenery');
  await page.locator('[role=dialog] g[role=button][data-space]').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await stock(page, 'Player 1', 'megacredits')).toBe(36 - 23);
  expect(await tr(page, 'Player 1')).toBe(21);

  await page.getByRole('button', { name: /^Undo/ }).click();
  expect(await stock(page, 'Player 1', 'megacredits')).toBe(36);
  expect(await tr(page, 'Player 1')).toBe(20);

  await page.reload();
  await expect(column(page, 'Player 1')).toContainText('Ecoline');
  expect(await stock(page, 'Player 2', 'megacredits')).toBe(51);
  expect(await stock(page, 'Player 1', 'megacredits')).toBe(36);
});

test('the app asks when it needs a choice; Back undoes an answer and Cancel drops the action', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), twoCorps);
  await page.goto('/resources');
  await expect(column(page, 'Ann')).toContainText('Ecoline');

  // Comet: whose plants to remove, then an ocean (a space to tap; tiles are placed last).
  await openActions(page, 'Ben');
  await page.getByRole('dialog').getByRole('button', { name: /^Play a card/ }).click();
  await pickCard(page, 'Comet');
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('plants');
  await page.getByRole('dialog').getByRole('button', { name: /^Ann/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('ocean');
  await page.getByRole('button', { name: /Back/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toContainText('plants');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await stock(page, 'Ben', 'megacredits')).toBe(57);

  await openActions(page, 'Ben');
  await page.getByRole('dialog').getByRole('button', { name: /^Play a card/ }).click();
  await pickCard(page, 'Comet');
  await page.getByRole('dialog').getByRole('button', { name: /^Ann/ }).click();
  await page.locator('[role=dialog] g[role=button][data-space]').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // CrediCor gives 4 M€ back after a card costing 20 or more.
  expect(await stock(page, 'Ben', 'megacredits')).toBe(57 - 21 + 4);
  expect(await tr(page, 'Ben')).toBe(22);
  expect(await stock(page, 'Ann', 'plants')).toBe(0);
  await expect(page.getByTestId('globals')).toContainText('-28 °C');
  await expect(page.getByTestId('globals')).toContainText('1/9');
});

test('production, then research: name your cards, come back, record everyone', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), [...twoCorps, { t: 'pass', p: 0 }, { t: 'pass', p: 1 }]);
  await page.goto('/resources');
  await page.getByTestId('phase-bar').getByRole('button', { name: 'Production' }).click();
  // Ecoline: 36 M€ + 20 TR; 3 plants + 2 production.
  expect(await stock(page, 'Ann', 'megacredits')).toBe(56);
  expect(await stock(page, 'Ann', 'plants')).toBe(5);
  await expect(page.getByTestId('phase-bar')).toContainText('Generation 2: research');

  await page.getByRole('button', { name: 'Cards bought' }).click();
  // Naming first: two cards named set Ann's count to 2, and the window stays open.
  await page.getByRole('button', { name: 'Name your cards' }).click();
  await pickCard(page, 'Lichen');
  await pickCard(page, 'Birds');
  await page.getByRole('button', { name: /^Done/ }).click();
  const research = page.getByRole('dialog', { name: 'Research phase' });
  await expect(research).toContainText('Lichen, Birds');
  await expect(research.getByRole('button', { name: 'Named 2' })).toBeVisible();
  // Then Ben's count, then one Record for everyone.
  await page.getByRole('button', { name: 'Ben: cards bought: more' }).click();
  await research.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(research).toHaveCount(0);
  expect(await stock(page, 'Ann', 'megacredits')).toBe(50);
  await expect(column(page, 'Ann')).toContainText('2 in hand (2 named)');
  await expect(column(page, 'Ben')).toContainText('1 in hand');

  await page.getByRole('link', { name: 'Cards' }).click();
  await page.getByRole('tab', { name: /Hand/ }).click();
  await expect(page.getByRole('button', { name: /^Lichen/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Birds/ })).toBeVisible();
});

test('a solo game places the neutral cities and starts at 14 TR', async ({ page }) => {
  await seed(page, config(['Solo']), []);
  await page.goto('/resources');
  expect(await tr(page, 'Solo')).toBe(14);
  await page.getByRole('button', { name: 'Neutral cities' }).click();
  for (let k = 0; k < 4; k++) await page.locator('[role=dialog] g[role=button][data-space]').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Neutral cities' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Board' }).click();
  await expect(page.getByText('No milestones or awards in a solo game.')).toBeVisible();
});

test('the last generation ends in a score table', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), [
    ...twoCorps,
    { t: 'adjust', p: 0, changes: { temperature: 19, oxygen: 14, oceans: 9 } },
    { t: 'pass', p: 0 },
    { t: 'pass', p: 1 },
    { t: 'production', p: -1 },
  ]);
  await page.goto('/resources');
  await expect(page.getByTestId('phase-bar')).toContainText('Last generation');
  await page.getByRole('button', { name: 'Finish game' }).click();
  const table = page.getByTestId('scores');
  await expect(table).toContainText('Terraform rating');
  await expect(table.getByRole('row').last()).toContainText('Total');
  await expect(table.getByRole('row').last()).toContainText('20');
});

test('the Strategy screen reads the win con and ranks moves', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), twoCorps);
  await page.goto('/resources');
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('link', { name: 'Strategy' }).click();
  await page.waitForURL('**/strategy');
  const panel = page.getByRole('main');
  await expect(panel.getByRole('region', { name: 'Win con' }).getByRole('listitem').first()).toContainText('Plants and greeneries');
  await expect(panel.getByRole('region', { name: 'Suggested moves' }).getByRole('listitem').first()).toBeVisible();
  await expect(panel).toContainText('Name the cards in your hand');
});

test('Adjust fixes any count', async ({ page }) => {
  await seed(page, config(['Ann', 'Ben']), twoCorps);
  await page.goto('/resources');
  await openActions(page, 'Ann');
  await page.getByRole('dialog').getByRole('button', { name: /^Adjust/ }).click();
  await page.getByRole('button', { name: 'steel stock change: more' }).click();
  await page.getByRole('button', { name: 'steel stock change: more' }).click();
  await page.getByRole('button', { name: 'heat production change: more' }).click();
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  expect(await stock(page, 'Ann', 'steel')).toBe(2);
  await expect(column(page, 'Ann').locator('[aria-label^="heat:"]')).toHaveAttribute('aria-label', /production 1/);
});

const big = config(['Ann', 'Ben', 'Cat', 'Dev', 'Eve'], {
  modules: { venus: true, colonies: true, prelude: true, turmoil: true, promo: true },
  map: 'amazonis-planitia',
  colonies: ['Ceres', 'Europa', 'Ganymede', 'Io', 'Luna', 'Callisto', 'Pluto'],
});
const corps = ['Ecoline', 'CrediCor', 'Helion', 'Teractor', 'ThorGate'];
const preludes = [
  ['Donation', 'Allied Bank'],
  ['Metals Company', 'Supply Drop'],
  ['Power Generation', 'Smelting Plant'],
  ['Mohole', 'Biosphere Support'],
  ['Donation', 'Supply Drop'],
];
const bigActions = [
  { t: 'turmoilSetup', p: -1, choices: ['Sponsored Projects', 'Pandemic'] },
  ...corps.map((card, p) => ({ t: 'corp', p, card, kept: 3 })),
  ...preludes.flatMap((pair, p) => pair.map((card) => ({ t: 'prelude', p, card }))),
];

for (const path of ['/resources', '/strategy', '/board', '/cards?tab=hand', '/cards?tab=play&player=2']) {
  test(`${path} fits with five players and every expansion, without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await seed(page, big, bigActions);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    if (path === '/resources') {
      await expect(page.getByTestId('player-column')).toHaveCount(5);
      await expect(column(page, 'Eve')).toContainText('ThorGate');
      await expect(column(page, 'Eve')).toBeInViewport({ ratio: 1 });
      // Setup actions are not turns: the first player (Ann, the phone's player) starts.
      await expect(page.getByTestId('phase-bar')).toContainText('Your turn');
      for (const panel of ['Action', 'Log']) {
        await page.getByRole('button', { name: panel, exact: panel !== 'Action' }).first().click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await noOverflow(page);
        await page.getByRole('button', { name: 'Close' }).click();
      }
    }
    if (path === '/board') {
      await expect(page.locator('svg [data-space]')).toHaveCount(91);
      for (const tab of ['Colonies', 'Turmoil']) {
        await page.getByRole('tab', { name: tab }).click();
        await noOverflow(page);
      }
    }
    await noOverflow(page);
    expect(errors).toEqual([]);
  });
}
