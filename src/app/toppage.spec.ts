const { test } = require('@playwright/test');

test('visual regression test', async ({ page }) => {
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: '__screenshots__/toppage.png', fullPage: true });
});