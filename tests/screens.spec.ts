import { test, expect } from '@playwright/test';
import { noOverflow } from './helpers';

for (const path of ['/', '/setup', '/cards', '/cards?card=Pristar', '/about']) {
  test(`${path} fits a phone held sideways, without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const [w, h] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    expect(w).toBeLessThanOrEqual(844);
    expect(h).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });
}

test('the rail holds the spec\'s screens', async ({ page }) => {
  await page.goto('/cards');
  const nav = page.getByRole('navigation', { name: 'Screens' });
  for (const name of ['Setup', 'Resources', 'Strategy', 'Board', 'Cards']) await expect(nav.getByRole('link', { name })).toBeInViewport();
  await noOverflow(page);
});

test('the game screens point to Setup when no game is in progress', async ({ page }) => {
  for (const path of ['/resources', '/strategy']) {
    await page.goto(path);
    await expect(page.getByText('No game in progress')).toBeVisible();
    await noOverflow(page);
  }
});

test('the About screen links the source and credits the card data', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: /github\.com\/TheSilverKnight8\/tm-companion-app/ })).toBeVisible();
  await expect(page.getByText('GNU General Public License')).toBeVisible();
  await expect(page.getByText(/version [0-9a-f]{7}/)).toBeVisible();
});
