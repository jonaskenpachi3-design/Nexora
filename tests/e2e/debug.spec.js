import { test, expect } from '@playwright/test';

test('debug - check console errors', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('CONSOLE ERROR:', msg.text());
    }
  });
  page.on('pageerror', error => {
    errors.push(error.message);
    console.log('PAGE ERROR:', error.message);
  });

  await page.goto('/');
  await page.waitForTimeout(5000);

  console.log('All errors:', errors);
  console.log('appReady:', await page.evaluate(() => window.appReady));
});