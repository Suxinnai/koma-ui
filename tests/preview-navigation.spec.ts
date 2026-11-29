import { expect, test } from '@playwright/test';

for (const component of ['Menu', 'Dropdown']) {
  test(`${component} state links close the explorer and reach the actual workbench`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    await page.getByRole('searchbox', { name: '搜索组件名称或用途' }).fill(component.toLowerCase());
    await page.getByRole('button', { name: `探索 ${component} 的状态与用法`, exact: true }).click();
    const details = page.locator('#component-details-dialog');
    if (component === 'Dropdown') await details.locator('koma-dropdown button[slot="trigger"]').click();
    await details.getByRole('menuitem', { name: /前往项目工作台/ }).click();
    await expect(details).toBeHidden();
    await expect(page).toHaveURL(/#workbench$/);
    await expect(page.locator('#workbench-title')).toBeFocused();
    await expect(page.locator('#workbench-title')).toBeInViewport();
  });
}

test('local Link targets stay inside the active example and cancelled global links remain cancelled', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '探索 Link 的状态与用法', exact: true }).click();
  const details = page.locator('#component-details-dialog');
  await details.getByRole('link', { name: /project-notes-with-a-very-long-file-name/ }).click();
  await expect(details).toBeVisible();
  await expect(page).toHaveURL(/#foundation-link-state-target$/);
  await expect(details.locator('#foundation-link-state-target')).toBeInViewport();
  const before = page.url();
  await details.locator('koma-link[href="#workbench"]').evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }));
  await details.getByRole('link', { name: /去本页的真实项目工作台/ }).click();
  await expect(details).toBeVisible();
  await expect(page).toHaveURL(before);
});

test('new-window Link examples retain their native browsing context and current document path', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '探索 Link 的状态与用法', exact: true }).click();
  const details = page.locator('#component-details-dialog');
  await details.getByRole('tab', { name: '新窗口保护', exact: true }).click();
  const popupPromise = page.waitForEvent('popup');
  await details.getByRole('link', { name: /新窗口打开本页首页/ }).click();
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded');
  expect(new URL(popup.url()).pathname).toBe(new URL(page.url()).pathname);
  expect(new URL(popup.url()).hash).toBe('#top');
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  await popup.close();
  await expect(details).toBeVisible();
});

test('List links reveal a filtered component target rather than navigating to hidden content', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '展示', exact: true }).click();
  await expect(page.locator('#component-table')).toBeHidden();
  await page.locator('#component-list').getByRole('link', { name: /查看表格示例/ }).click();
  await expect(page.locator('#component-table')).toBeVisible();
  await expect(page.locator('#component-table')).toBeInViewport();
  await expect(page).toHaveURL(/#component-table$/);
  await page.getByRole('button', { name: '展示', exact: true }).click();
  await page.getByRole('button', { name: '探索 List 的状态与用法', exact: true }).click();
  await page.locator('#component-details-dialog').getByRole('link', { name: /浏览文件树/ }).click();
  await expect(page.locator('#component-details-dialog')).toBeHidden();
  await expect(page.locator('#component-tree')).toBeVisible();
  await expect(page.locator('#title-tree')).toBeFocused();
  await expect(page).toHaveURL(/#component-tree$/);
});

test('authored gallery anchor destinations remain reachable in each category', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  for (const category of ['foundation', 'input', 'file', 'form', 'navigation', 'display', 'feedback', 'data', 'overlay']) {
    await page.locator(`[data-category="${category}"]`).click();
    const issues = await page.evaluate(() => {
      const issues: string[] = [];
      for (const card of document.querySelectorAll<HTMLElement>('article[data-component]:not([hidden])')) {
        for (const link of card.querySelectorAll<HTMLElement>('.card-preview a[href], .card-preview koma-link[href]')) {
          const href = link.getAttribute('href') || '';
          if (!href.startsWith('#')) continue;
          const target = document.getElementById(decodeURIComponent(href.slice(1)));
          if (!target) { issues.push(`${card.dataset.component}: missing ${href}`); continue; }
          const hidden = target.closest('[hidden]');
          const targetCard = target.closest<HTMLElement>('article[data-component]');
          if (hidden && !(hidden === targetCard && targetCard?.hidden)) issues.push(`${card.dataset.component}: hidden ${href}`);
          else if (!hidden && !target.getClientRects().length) issues.push(`${card.dataset.component}: not rendered ${href}`);
        }
      }
      return issues;
    });
    expect(issues, category).toEqual([]);
  }
});
