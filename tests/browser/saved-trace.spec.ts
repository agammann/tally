import { readFile } from 'node:fs/promises';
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

    const download = page.waitForEvent('download');
    await trace.getByRole('link', { name: 'Download trace (JSON)' }).click();
    const file = await download;
    const downloaded = JSON.parse(await readFile(await file.path(), 'utf8'));
    expect(downloaded).toEqual(events);

    const writes = await page.evaluateHandle(() => {
      const values: string[] = [];
      navigator.clipboard.writeText = async text => { values.push(text); };
      return values;
    });
    const copy = trace.getByRole('button', { name: 'Copy invocation ID' });
    await copy.press('Enter');
    await expect(trace.getByRole('status')).toHaveText('Invocation ID copied.');
    expect(await writes.jsonValue()).toEqual([downloaded[0].invocationId]);

    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    });
    await copy.click();
    await expect(trace.getByRole('status')).toContainText('Copy unavailable');
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(events[0].invocationId);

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

for (const [name, response] of [
  ['JSON error', { status: 503, json: { error: 'Unavailable' } }],
  ['failed status with a boolean', { status: 503, json: { setupRequired: false } }],
  ['plain text error', { status: 503, body: 'Unavailable' }],
  ['missing setup flag', { status: 200, json: {} }],
  ['non-boolean setup flag', { status: 200, json: { setupRequired: 'false' } }],
  ['invalid JSON', { status: 200, body: '{' }],
] as const) {
  test(`setup check keeps submission disabled on ${name}`, async ({ page }) => {
    await page.route('**/api/setup', route => route.fulfill(response));
    await page.goto('/login');
    await expect(page.getByText('Unable to connect. Check application readiness.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Parcel lookup' })).toBeVisible();
  });
}
