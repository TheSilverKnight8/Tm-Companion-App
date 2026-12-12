import { test, expect } from '@playwright/test';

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

test('the screens still to come say which stage brings them', async ({ page }) => {
  await page.goto('/cards');
  const nav = page.getByRole('navigation', { name: 'Screens' });
  await expect(nav).toContainText('Resources');
  await expect(nav).toContainText('Stage 2');
  await expect(nav).toContainText('Board');
  await expect(nav).toContainText('Stage 3');
});

test('the About screen links the source and credits the card data', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: /github\.com\/TheSilverKnight8\/tm-companion-app/ })).toBeVisible();
  await expect(page.getByText('GNU General Public License')).toBeVisible();
  await expect(page.getByText(/version [0-9a-f]{7}/)).toBeVisible();
});
