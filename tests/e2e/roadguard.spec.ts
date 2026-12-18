import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR =
  'C:/Users/kreth/.gemini/antigravity/brain/6a558093-ff3b-4518-9bdc-5a704fb27853/scratch/screenshots';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('ROADGUARD 360 Real-Time Data & Full-Stack E2E Verification', () => {
  test('real-time live GPS cockpit (zero sample defaults) + registration + simulation lab', async ({
    context,
    page,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    const tmpPhoto = path.join(SCREENSHOT_DIR, 'test-moto.png');
    fs.writeFileSync(tmpPhoto, TINY_PNG);

    // Grant real browser geolocation & provide live GPS coordinates
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({
      latitude: 12.9716,
      longitude: 77.5946,
      accuracy: 8,
    });

    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Welcome page (no sample Quick Demo button)
    await page.goto('/welcome');
    await expect(page.getByText('ROADGUARD 360', { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId('welcome-quick-demo-btn')).toHaveCount(0);
    await page.getByTestId('welcome-register-btn').click();

    // 2. Register Motorcycle with real photo upload
    await expect(page).toHaveURL(/\/register/);
    await page.getByTestId('catalog-search-input').fill('Duke');
    await page.getByTestId('catalog-item-ktm-duke-390').click();
    await page.getByTestId('input-rider-name').fill('Live Rider');
    await page.locator('input[type="file"]').setInputFiles(tmpPhoto);
    await expect(page.getByAltText('Uploaded motorcycle')).toBeVisible({ timeout: 8_000 });
    await page.getByTestId('submit-motorcycle-btn').click();

    // 3. Real-Time Cockpit (defaults to LIVE DATA mode with real browser GPS_SINGLE & honest -- for unconnected CAN/cameras)
    await expect(page).toHaveURL(/\/cockpit/);
    await expect(page.getByTestId('operating-mode-badge')).toHaveText('LIVE DATA');
    await expect(page.getByTestId('cockpit-motorcycle-photo')).toBeVisible();
    await expect(page.getByText('GPS_SINGLE').first()).toBeVisible({ timeout: 10_000 });
    // Unconnected CAN gear/RPM must show '-' / '--' rather than fake sample values
    await expect(page.getByTestId('cockpit-gear-value')).toHaveText('-');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/live-01-cockpit-realtime.png`, fullPage: true });

    // 4. Reload to verify SQLite persistence
    await page.reload();
    await expect(page.getByText('KTM 390 Duke').first()).toBeVisible();

    // 5. Explicitly open Simulation Lab to test multi-vehicle & all-side accident meters
    await page.goto('/simulation');
    await page.getByTestId('scenario-btn-multiple_vehicles').click();
    await expect(page.getByTestId('operating-mode-badge')).toHaveText('SIMULATION', {
      timeout: 8_000,
    });

    await page.goto('/cockpit');
    for (const side of [
      'front',
      'front_left',
      'front_right',
      'left',
      'right',
      'rear_left',
      'rear',
      'rear_right',
    ]) {
      await expect(page.getByTestId(`accident-meter-${side}`)).toBeVisible();
    }
    await expect(page.getByTestId('accident-meter-percent')).not.toHaveText('UNKNOWN', {
      timeout: 8_000,
    });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/live-02-cockpit-sim-active.png`, fullPage: true });

    // Verify 360° Predictive Radar + Phase 4 Kinematics Table
    await page.goto('/monitor');
    await expect(page.getByText('Trajectory')).toBeVisible();
    await expect(page.getByText('CPA Point')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/live-03-monitor-predictive.png`, fullPage: true });

    // Verify History table records events with CPA / Rel Vel columns
    await page.goto('/history');
    await expect(page.getByRole('columnheader', { name: 'Rel Vel' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Dist / CPA / TTC' })).toBeVisible();

    // 6. Return cleanly to Live Data mode
    await page.goto('/cockpit');
    const returnBtn = page.getByTestId('cockpit-return-live-btn');
    if (!(await returnBtn.isVisible())) {
      await page.getByTestId('toggle-demo-mode-btn').click();
    }
    await returnBtn.click();
    await expect(page.getByTestId('operating-mode-badge')).toHaveText('LIVE DATA', {
      timeout: 8_000,
    });

    // 7. Visit remaining pages and verify zero pageerrors
    for (const route of [
      '/monitor',
      '/road-intelligence',
      '/traffic-intelligence',
      '/blind-turn',
      '/profiles',
      '/health',
      '/diagnostics',
      '/history',
      '/settings',
    ]) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();
    }

    expect(consoleErrors).toEqual([]);
  });
});
