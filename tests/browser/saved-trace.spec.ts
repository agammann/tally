import { expect, test } from '@playwright/test';
import events from '../../apps/tally/app/login/lookup.json' with { type: 'json' };

for (const setupRequired of [false, true]) {
  test(`saved lookup is visible before ${setupRequired ? 'owner setup' : 'sign-in'}`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/api/')) requests.push(request.method() + ' ' + new URL(request.url()).pathname);
    });
    await page.route('**/api/setup', route => route.fulfill({ json: { setupRequired } }));
    await page.goto('/');
    const trace = page.getByRole('region', { name: 'Parcel lookup' });
    await expect(trace).toContainText(/Expected start.*tool_started.*Expected finish.*tool_finished.*success/s);
    await expect(trace.locator('dd').filter({ hasText: 'success' }).getByText(events[0].invocationId, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: setupRequired ? 'Create owner' : 'Sign in' })).toBeEnabled();
    await trace.locator('summary').press('Enter');
    const saved = JSON.parse(await trace.locator('pre').innerText());
    expect(saved).toEqual(events);
    expect(saved).toHaveLength(2);
    expect(saved[0].invocationId).toBeTruthy();
    expect(saved[1].invocationId).toBe(saved[0].invocationId);
    expect(JSON.stringify(saved)).not.toMatch(/fictional-parcel|ingestionId/);
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(requests).toEqual(['GET /api/setup']);
  });
}
