import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1100]) {
    test(`@visual native surfaces ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme as 'light' | 'dark' });
      await page.goto(`/tests/visual-fixture.html?theme=${theme}`);
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator('#specimens')).toHaveScreenshot(`native-surfaces-${theme}-${width}.png`);
    });
  }
}

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1100]) {
    for (const surface of ['date-picker', 'time-picker', 'drawer', 'popconfirm']) {
      test(`@visual active paper ${surface} ${theme} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 960 });
        await page.clock.setFixedTime(new Date('2026-11-20T12:00:00Z'));
        await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme as 'light' | 'dark' });
        await page.goto('/');
        await page.getByLabel('选择动效强度').selectOption('off');
        await page.getByLabel('选择外观').selectOption(theme);
        await page.evaluate(() => document.fonts.ready);
        const card = page.locator(`#component-${surface}`);
        await card.scrollIntoViewIfNeeded();
        if (surface === 'drawer') {
          await card.getByRole('button', { name: '打开侧边纸面', exact: true }).click();
          await expect(card.getByRole('dialog')).toBeVisible();
        } else if (surface === 'popconfirm') {
          await card.getByRole('button', { name: '打开本地确认', exact: true }).click();
          await expect(card.locator('.surface')).toBeVisible();
        } else {
          await card.locator('.picker-trigger').click();
          await expect(card.locator('.picker-panel')).toBeVisible();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page).toHaveScreenshot(`paper-${surface}-${theme}-${width}.png`);
      });
    }
  }
}
