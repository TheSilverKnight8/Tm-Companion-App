import { expect, type Page } from '@playwright/test';

// Helpers for the tracker tests: a saved game put in place before the app loads, and the
// usual taps for recording an action.

type Modules = Record<'corpera' | 'venus' | 'colonies' | 'prelude' | 'prelude2' | 'turmoil' | 'promo', boolean>;

export const NO_MODULES: Modules = { corpera: true, venus: false, colonies: false, prelude: false, prelude2: false, turmoil: false, promo: false };

export function config(players: string[], o: { modules?: Partial<Modules>; map?: string; colonies?: string[] } = {}) {
  const colors = ['red', 'blue', 'green', 'yellow', 'black'];
  return {
    players: players.map((name, i) => ({ name, color: colors[i] })),
    me: 0,
    first: 0,
    map: o.map ?? 'tharsis',
    modules: { ...NO_MODULES, ...o.modules },
    draft: false,
    colonies: o.colonies ?? [],
  };
}

export type SeedAction = Record<string, unknown> & { t: string; p: number; choices?: unknown[] };

/** Saves a game in the browser before the app starts (only if none is saved, so reloads keep changes). */
export async function seed(page: Page, cfg: ReturnType<typeof config>, actions: SeedAction[]) {
  const saved = { format: 'mars-companion-game', version: 2, config: cfg, actions: actions.map((a) => ({ choices: [], ...a })), data: '', started: '' };
  await page.addInitScript(
    ([k, v]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    },
    ['mars-companion.game', JSON.stringify(saved)],
  );
}

export const column = (page: Page, name: string) => page.getByRole('button', { name: `${name}: record an action` });

/** A resource's stock in a player's column. */
export async function stock(page: Page, name: string, res: string) {
  const label = await column(page, name).locator(`[aria-label^="${res}:"]`).getAttribute('aria-label');
  return Number(/: (-?\d+),/.exec(label ?? '')?.[1]);
}

export async function tr(page: Page, name: string) {
  return Number(await column(page, name).locator('span.text-lg').textContent());
}

export async function pickCard(page: Page, name: string) {
  await page.getByLabel('Search cards by name').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
}

export async function openActions(page: Page, player: string) {
  await column(page, player).click();
  await expect(page.getByRole('dialog', { name: 'Record an action' })).toBeVisible();
}

export async function noOverflow(page: Page) {
  const [w, h] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  expect(w).toBeLessThanOrEqual(844);
  expect(h).toBeLessThanOrEqual(390);
}
