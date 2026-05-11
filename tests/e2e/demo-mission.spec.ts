import { test, expect } from '@playwright/test';

test('login → launch demo mission → see streaming agents → mission detail loads', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@materials.ai');
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: /continue/i }).click();

  await page.waitForURL('**/mission-control', { timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Launch demo mission via the prominent button.
  const launch = page.getByRole('button', { name: /launch demo mission/i }).first();
  await launch.click();

  // Should redirect to /missions/<id>.
  await page.waitForURL(/\/missions\/[^/]+$/, { timeout: 60_000 });

  // Agent kanban should populate within reasonable time.
  await expect(page.getByText(/Agents/i).first()).toBeVisible();

  // Wait for at least one agent card to appear.
  await page.waitForSelector('text=/root cause|supplier batch|process telemetry|vision|degradation/i', {
    timeout: 60_000,
  });

  // Wait for the mission to progress: at least one artifact eventually appears.
  await page.waitForSelector('text=/artifact|ready for review|approved/i', { timeout: 120_000 });
});
