import { test, expect } from '@playwright/test';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import { workspaceUrl } from './workspace';

// Full, non-AI user journey: create project → upload document → verify it shows → navigate → delete.
// This purposely skips AI-dependent steps so the suite is deterministic without Ollama.
test('user journey: create project, upload doc, see it in the project', async ({ page }) => {
  const projectName = `Playwright Project ${Date.now()}`;

  // 1. Create project
  await page.goto(workspaceUrl('/projects'));
  await page.getByLabel('Name').fill(projectName);
  await page.getByLabel('Description').fill('Playwright end-to-end run');
  await page.getByRole('button', { name: /Create project/i }).click();
  await expect(page.getByRole('link', { name: projectName })).toBeVisible();

  // 2. Write a small spec file to disk and upload it on Documents page
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-'));
  const specPath = path.join(tmp, `spec-${Date.now()}.md`);
  await fs.writeFile(
    specPath,
    '# Login\n\nThe user shall log in with email and password.\nFailed attempts shall be rate-limited.\n',
  );

  await page.getByRole('link', { name: /^Documents$/ }).click();
  await expect(page.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible();

  // Pick the project we just made from the Select
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: projectName }).click();

  // Upload via the hidden file input (react-dropzone renders one)
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(specPath);

  // The uploaded file should appear in the All documents table
  await expect(page.getByRole('link', { name: path.basename(specPath) })).toBeVisible({
    timeout: 20_000,
  });

  // 3. Navigate to the project detail page and confirm the project renders
  await page.getByRole('link', { name: /^Projects$/ }).click();
  await page.getByRole('link', { name: projectName }).click();
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible();
  await expect(page.getByText(/Documents/)).toBeVisible();

  // 4. Reports page lists this project
  await page.getByRole('link', { name: /^Reports$/ }).click();
  await expect(
    page.getByRole('link', { name: projectName }).first(),
  ).toBeVisible();

  // Cleanup: delete the project. Accept the confirm() dialog.
  page.once('dialog', (d) => d.accept());
  await page.getByRole('link', { name: /^Projects$/ }).click();
  const row = page.getByRole('link', { name: projectName }).locator('..').locator('..').locator('..');
  await row.getByRole('button', { name: 'Delete project' }).click();
  await expect(page.getByRole('link', { name: projectName })).toHaveCount(0);
});

test('reports page downloads Excel, PDF, and JSON scoped to the workspace', async ({ page }) => {
  // Create a throwaway project so the Reports page has content
  const name = `Reports Test ${Date.now()}`;
  await page.goto(workspaceUrl('/projects'));
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: /Create project/i }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();

  await page.goto(workspaceUrl('/reports'));

  const [excel] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Excel/ }).click(),
  ]);
  expect(excel.suggestedFilename()).toMatch(/\.xlsx$/);

  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /PDF/ }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);

  const [json] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /JSON/ }).click(),
  ]);
  expect(json.suggestedFilename()).toMatch(/\.json$/);
  const jsonPath = await json.path();
  expect(jsonPath).toBeTruthy();
  const body = JSON.parse(await fs.readFile(jsonPath as string, 'utf8'));
  expect(body.project.name).toBe(name);

  // Cleanup
  page.once('dialog', (d) => d.accept());
  await page.getByRole('link', { name: /^Projects$/ }).click();
  const row = page.getByRole('link', { name }).locator('..').locator('..').locator('..');
  await row.getByRole('button', { name: 'Delete project' }).click();
});
