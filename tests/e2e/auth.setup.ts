import { test as setup } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { loadLocalEnv } from './env';
import {
  AUTH_DIR,
  CREDENTIALS_PATH,
  STATE_PATH,
  WORKSPACE_PATH,
} from './paths';

setup('authenticate with an ephemeral Supabase e2e user', async ({ page }) => {
  loadLocalEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for authenticated e2e tests.',
    );
  }

  await fs.mkdir(AUTH_DIR, { recursive: true });

  const email = `e2e+${Date.now()}-${crypto.randomBytes(4).toString('hex')}@example.com`;
  const password = `E2e!${crypto.randomBytes(12).toString('hex')}`;
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: 'E2E Tester' },
  });
  if (error || !data.user) {
    throw new Error(`Could not create e2e Supabase user: ${error?.message ?? 'no user'}`);
  }

  await fs.writeFile(
    CREDENTIALS_PATH,
    JSON.stringify({ userId: data.user.id, email }, null, 2),
  );

  try {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(/\/w\/[^/]+/, { timeout: 30_000 });

    const match = /^\/w\/([^/]+)/.exec(new URL(page.url()).pathname);
    if (!match) throw new Error(`Unexpected post-sign-in URL: ${page.url()}`);
    const slug = decodeURIComponent(match[1]);

    await fs.writeFile(WORKSPACE_PATH, JSON.stringify({ slug }, null, 2));
    await page.context().storageState({ path: STATE_PATH });
  } catch (err) {
    await admin.auth.admin.deleteUser(data.user.id).catch(() => {});
    await fs.rm(CREDENTIALS_PATH, { force: true });
    throw err;
  }
});
