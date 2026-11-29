import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const theme of ['light', 'dark']) {
  test(`@a11y gallery controls, states and landmarks in ${theme}`, async ({ page }) => {
    test.setTimeout(30_000);
    await page.goto('/');
    await page.getByLabel('选择外观').selectOption(theme);
    await page.getByLabel('选择动效强度').selectOption('off');
    await expect(page.locator('#project-list koma-card')).toHaveCount(3);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations).toEqual([]);
  });
  for (const view of ['workspace', 'projects', 'project', 'icon-notes', 'link-notes']) {
    test(`@a11y standalone ${view} page in ${theme}`, async ({ page }) => {
      test.setTimeout(30_000);
      await page.emulateMedia({ colorScheme: theme as 'light' | 'dark', reducedMotion: 'reduce' });
      await page.goto(`/examples.html?view=${view}`);
      await expect(page.locator('main h1')).toBeVisible();
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(result.violations).toEqual([]);
    });
  }
}

test('@a11y invalid project form explains failure without losing input', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.locator('#new-project').getByRole('button').click();
  const form = page.locator('#project-form');
  await form.getByRole('textbox', { name: '一句话说明', exact: true }).fill('错误后也要保留这份内容。');
  await form.getByRole('button', { name: '应用到本页' }).click();
  await expect(page.locator('#project-dialog').getByRole('dialog')).toBeVisible();
  await expect(form.getByRole('textbox', { name: '项目名称', exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByRole('textbox', { name: '一句话说明', exact: true })).toHaveValue('错误后也要保留这份内容。');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(result.violations).toEqual([]);
});

test('@a11y query result table and detail drawer expose real structure', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '切换为表格视图', exact: true }).click();
  const table = page.locator('#project-table');
  await expect(table.getByRole('table')).toBeVisible();
  const tableResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(tableResult.violations).toEqual([]);
  await table.getByRole('button', { name: '查看日常动作研究的详情', exact: true }).click();
  await expect(page.locator('#project-detail').getByRole('dialog')).toBeVisible();
  const drawerResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(drawerResult.violations).toEqual([]);
});

for (const theme of ['light', 'dark']) {
  test(`@a11y active paper pickers and decisions in ${theme}`, async ({ page }) => {
    test.setTimeout(30_000);
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    await page.getByLabel('选择外观').selectOption(theme);
    for (const surface of ['date-picker', 'time-picker', 'dropdown', 'popconfirm']) {
      const card = page.locator(`#component-${surface}`);
      if (surface === 'dropdown' || surface === 'popconfirm') await card.locator('button[slot="trigger"]').click();
      else await card.locator('.picker-trigger').click();
      await expect(card.locator(surface === 'date-picker' || surface === 'time-picker' ? '.picker-panel' : '.surface')).toBeVisible();
      const result = await new AxeBuilder({ page }).include(`#component-${surface}`).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(result.violations, surface).toEqual([]);
      await page.keyboard.press('Escape');
    }
  });
}
