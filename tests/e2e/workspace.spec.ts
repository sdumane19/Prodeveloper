import { test, expect } from '@playwright/test';

test('workspace loads with its product identity and starter templates', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('PROMPTX AI');
  await expect(page.getByText('PROMPTX', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /Turn your ideas/i })).toBeVisible();
  await expect(page.getByText('START WITH A TEMPLATE')).toBeVisible();
});

test('navigation opens the projects view and its empty state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await expect(page.getByRole('heading', { name: /My projects/i })).toBeVisible();
  await expect(page.getByText('No projects yet')).toBeVisible();
  await page.getByRole('button', { name: /New build/ }).click();
  await expect(page.getByRole('heading', { name: /Turn your ideas/i })).toBeVisible();
});

test('account dialog opens and exposes sign-in fields', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /My account/ }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
});

test('system status renders a controlled API health response', async ({ page }) => {
  await page.route('**/api/health', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, service: 'PROMPTX API', aiConfigured: false, buildRunnerEnabled: false, accountStorageConfigured: true, accountStorageConnected: true })
  }));
  await page.goto('/');
  await page.getByRole('button', { name: /System status/ }).click();
  await expect(page.getByRole('heading', { name: /System status/i })).toBeVisible();
  await expect(page.getByText('Operational')).toBeVisible();
  await expect(page.getByText('Connected')).toBeVisible();
});
