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

test('legacy flat URL redirects into the active workspace', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(
    new RegExp(`/w/[^/]+/projects(\\?.*)?$`),
  );
  await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible();
});

test('signed-out visitors are redirected and API requests return 401', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto(workspaceUrl());
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  const apiResponse = await context.request.get('/api/workspaces');
  expect(apiResponse.status()).toBe(401);
  await context.close();
});

test('unknown workspace slugs render 404', async ({ page }) => {
  const response = await page.goto('/w/definitely-not-a-real-workspace-slug');
  expect(response?.status()).toBe(404);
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
