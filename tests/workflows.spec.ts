import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`query, table, detail, edit and no-results recovery at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 940 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const query = page.locator('#project-query').getByRole('searchbox');
    await query.fill('林可');
    await expect(page.locator('#project-count')).toContainText('1 个项目');
    await expect(page.locator('#project-list')).toContainText('日常动作研究');
    await expect(page.locator('#project-list')).not.toContainText('角色表情小集');
    await page.getByRole('button', { name: '切换为表格视图', exact: true }).click();
    const table = page.locator('#project-table');
    await expect(table.getByRole('table')).toBeVisible();
    await table.getByRole('button', { name: '查看日常动作研究的详情', exact: true }).click();
    const detail = page.locator('#project-detail');
    await expect(detail.getByRole('dialog', { name: '日常动作研究', exact: true })).toBeVisible();
    await expect(detail.locator('#project-detail-content')).toContainText('24');
    await detail.getByRole('button', { name: '编辑此项目' }).click();
    await expect(detail.getByRole('dialog')).toBeHidden();
    const form = page.locator('#project-form');
    await expect(form.getByRole('textbox', { name: '项目名称', exact: true })).toHaveValue('日常动作研究');
    await form.getByRole('textbox', { name: '项目名称', exact: true }).fill('从详情编辑的动作研究');
    await form.getByRole('spinbutton').fill('48');
    await form.getByRole('button', { name: '应用到本页' }).click();
    await expect(page.locator('#project-dialog').getByRole('dialog')).toBeHidden();
    await expect(table.getByRole('row').filter({ hasText: '从详情编辑的动作研究' })).toContainText('48');
    await expect(table.getByRole('button', { name: '编辑从详情编辑的动作研究', exact: true })).toBeFocused();
    await expect(page.locator('#workspace-status')).toContainText('已更新');
    await query.fill('没有这个项目');
    await expect(table).toBeHidden();
    await expect(page.locator('#project-empty')).toBeVisible();
    await page.locator('#clear-project-query').getByRole('button').click();
    await expect(query).toHaveValue('');
    await expect(table.getByRole('row').filter({ hasText: '从详情编辑的动作研究' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('validation prevents mutation, correction commits once, cancel preserves existing data', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  const count = page.locator('#project-count');
  await page.locator('#new-project').getByRole('button').click();
  const form = page.locator('#project-form');
  const titleField = form.locator('koma-input[name="title"]');
  const title = form.getByRole('textbox', { name: '项目名称', exact: true });
  const submit = form.getByRole('button', { name: '应用到本页' });
  // The button submits after click dispatch. Wait for each native invalid event
  // before changing the title so that submission validates the intended value.
  await titleField.evaluate(field => {
    let invalidAttempts = 0;
    field.addEventListener('invalid', () => {
      invalidAttempts += 1;
      field.setAttribute('data-test-invalid-attempts', String(invalidAttempts));
    });
  });
  await form.getByRole('textbox', { name: '一句话说明', exact: true }).fill('校验失败后仍保留。');
  await submit.click();
  await expect(titleField).toHaveAttribute('data-test-invalid-attempts', '1');
  await expect(count).toContainText('3 个项目');
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  await title.fill('   ');
  await submit.click();
  await expect(titleField).toHaveAttribute('data-test-invalid-attempts', '2');
  await expect(count).toContainText('3 个项目');
  await expect(form.getByRole('textbox', { name: '一句话说明', exact: true })).toHaveValue('校验失败后仍保留。');
  await title.fill('通过校验的新项目');
  await submit.click();
  await expect(count).toContainText('4 个项目');
  await expect(page.locator('#gallery-toast').getByRole('status')).toContainText('已添加本页项目');
  await expect(page.locator('#project-pagination')).toBeVisible();
  await page.locator('#project-pagination').getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('#project-list')).toContainText('角色表情小集');
  await page.locator('#project-pagination').getByRole('button', { name: '上一页', exact: true }).click();
  await page.getByRole('button', { name: '编辑通过校验的新项目', exact: true }).click();
  await title.fill('取消时不能保存');
  await page.locator('#cancel-project').getByRole('button').click();
  await expect(page.locator('#project-list')).toContainText('通过校验的新项目');
  await expect(page.locator('#project-list')).not.toContainText('取消时不能保存');
});
