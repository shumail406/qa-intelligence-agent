import { test, expect } from '@playwright/test';
import { workspaceUrl } from './workspace';

test('home page renders with navigation tiles', async ({ page }) => {
  await page.goto(workspaceUrl());
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  // tile count links to the five main sections
  await expect(page.getByRole('link', { name: /Projects/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Documents/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Requirements/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Test Cases/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Risks/ }).first()).toBeVisible();
});

test('settings page shows Ollama connection section and reports status', async ({ page }) => {
  await page.goto(workspaceUrl('/settings'));
  await expect(page.getByRole('heading', { name: 'Ollama Connection' })).toBeVisible();
  // Either Connected or Offline must appear
  await expect(
    page.getByText(/Connected|Offline/).first(),
  ).toBeVisible({ timeout: 10_000 });
});

test('sidebar navigates between main sections', async ({ page }) => {
  const h1 = (name: string | RegExp) => page.getByRole('heading', { name, level: 1 });
  await page.goto(workspaceUrl());
  await page.getByRole('link', { name: /^Projects$/ }).click();
  await expect(h1('Projects')).toBeVisible();
  await page.getByRole('link', { name: /^Documents$/ }).click();
  await expect(h1('Documents')).toBeVisible();
  await page.getByRole('link', { name: /^Requirements$/ }).click();
  await expect(h1('Requirements')).toBeVisible();
  await page.getByRole('link', { name: /^Test Cases$/ }).click();
  await expect(h1(/Test cases/i)).toBeVisible();
  await page.getByRole('link', { name: /^Risks$/ }).click();
  await expect(h1('Risks')).toBeVisible();
  await page.getByRole('link', { name: /^Reports$/ }).click();
  await expect(h1('Reports')).toBeVisible();
});
