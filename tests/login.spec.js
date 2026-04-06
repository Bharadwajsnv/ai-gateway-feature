const { test, expect } = require('@playwright/test');

test('login test', async ({ page }) => {
  await page.goto('http://localhost:3000');

  await page.fill('#username', 'admin');
  await page.fill('#password', '1234');

  await page.click('#login-btn');

  await expect(page.locator('#username')).toHaveValue('admin');
  await expect(page.locator('#password')).toHaveValue('1234');
});