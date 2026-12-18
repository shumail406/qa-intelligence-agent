import { test, expect } from '@playwright/test';
import { workspaceUrl } from './workspace';

test('theme toggle switches to dark mode and persists on reload', async ({ page, context }) => {
  // Start fresh (no stored preference)
  await context.clearCookies();
  await page.goto(workspaceUrl());
  // Ensure we start in light mode
  await page.evaluate(() => {
    try {
      localStorage.removeItem('qa-theme');
    } catch {
      /* ignore */
    }
  });
  await page.reload();

  const html = page.locator('html');
  await expect(html).not.toHaveClass(/dark/);

  const toggle = page.getByRole('button', { name: /Switch to dark mode/i });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: /Switch to light mode/i })).toBeVisible();

  // Persist across a reload
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);

  // Toggle back
  await page.getByRole('button', { name: /Switch to light mode/i }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});
