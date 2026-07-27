const { chromium } = require('playwright');

(async () => {
  console.log('Launching browser to debug modal overflow...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', msg => console.log('[BROWSER]', msg.text()));

  // Log in as customer
  await page.goto('http://localhost:3001/login', { waitUntil: 'domcontentloaded' });
  await page.fill('input[type="text"]', 'contact@saimedical.com');
  await page.fill('input[type="password"]', 'password123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(3000);

  // Navigate to My Orders
  await page.goto('http://localhost:3001/user/orders', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  let overflowBefore = await page.evaluate(() => window.getComputedStyle(document.body).overflow);
  console.log('Overflow BEFORE opening modal:', overflowBefore);

  // Open the modal
  const viewDetailsBtn = page.locator('button:has-text("View Details")').first();
  await viewDetailsBtn.click();
  await page.waitForTimeout(2000);

  let overflowDuring = await page.evaluate(() => window.getComputedStyle(document.body).overflow);
  console.log('Overflow DURING modal open:', overflowDuring);

  // Click close (X button)
  const closeBtn = page.locator('button[title="Close"]').first();
  await closeBtn.click();
  await page.waitForTimeout(2000);

  let overflowAfter = await page.evaluate(() => window.getComputedStyle(document.body).overflow);
  console.log('Overflow AFTER closing modal:', overflowAfter);

  await browser.close();
})();
