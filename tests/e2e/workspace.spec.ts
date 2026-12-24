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


test('complete project journey plans, generates source, and persists locally', async ({ page }) => {
  const plan = {
    projectName: 'PROMPTX Test Studio',
    summary: 'A small responsive creative workspace.',
    platforms: ['Web'],
    engine: 'React',
    features: [{ name: 'Project dashboard', description: 'Organizes work.' }],
    architecture: [{ name: 'Frontend', responsibility: 'Renders the workspace.' }],
    milestones: [{ title: 'Starter release', tasks: ['Create the first screen.'] }],
    risks: ['Review generated source before publishing.']
  };
  await page.route('**/api/plan', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ plan })
  }));
  await page.route('**/api/generate', route => route.fulfill({
    status: 202, contentType: 'application/json', body: JSON.stringify({ jobId: 'e2e-job-1' })
  }));
  await page.route('**/api/generation-jobs/e2e-job-1', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      status: 'completed', phase: 'completed', message: 'Source generated.',
      progress: 100, stages: [],
      result: {
        files: [
          { path: 'index.html', language: 'html', purpose: 'Application entry point', content: '<!doctype html><html><head><title>Test Studio</title></head><body><h1>It works</h1></body></html>' }
        ],
        generationReport: { fileCount: 1, totalCharacters: 120, checks: [{ name: 'Entry point', status: 'passed' }] }
      }
    })
  }));

  await page.goto('/');
  await page.getByPlaceholder(/Example: Create a 3D football career game/i).fill('Build a responsive creative studio dashboard with a project list and clear navigation.');
  await page.getByRole('button', { name: /Generate plan/i }).click();
  await expect(page.getByRole('heading', { name: 'PROMPTX Test Studio' })).toBeVisible();
  await page.getByRole('button', { name: /Generate source code/i }).click();
  await expect(page.getByText('1 files · 120 characters')).toBeVisible();
  await expect(page.getByLabel('Edit source code')).toContainText('It works');

  await page.reload();
  await page.getByRole('button', { name: /My projects/ }).click();
  await expect(page.getByRole('heading', { name: 'PROMPTX Test Studio' })).toBeVisible();
  await expect(page.locator('.project-grid .project').filter({ has: page.getByRole('heading', { name: 'PROMPTX Test Studio' }) })).toBeVisible();
});

test('planning API errors are shown without creating a false project plan', async ({ page }) => {
  await page.route('**/api/plan', route => route.fulfill({
    status: 503, contentType: 'application/json',
    body: JSON.stringify({ message: 'AI provider is not configured on this server.' })
  }));
  await page.goto('/');
  await page.getByPlaceholder(/Example: Create a 3D football career game/i).fill('Build a responsive task planner with a dashboard and project reminders.');
  await page.getByRole('button', { name: /Generate plan/i }).click();
  await expect(page.getByText('AI provider is not configured on this server.')).toBeVisible();
  await expect(page.getByText('PROJECT BLUEPRINT')).toHaveCount(0);
});

test('mobile navigation switches between build and projects views', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const mobileNav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(mobileNav).toBeVisible();
  await mobileNav.getByRole('button', { name: /Projects/ }).click();
  await expect(page.getByRole('heading', { name: /My projects/i })).toBeVisible();
  await mobileNav.getByRole('button', { name: /Build/ }).click();
  await expect(page.getByRole('heading', { name: /Turn your ideas/i })).toBeVisible();
});
