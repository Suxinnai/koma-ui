import { expect, test, type Page } from '@playwright/test';
import type { KomaSelect, KomaTextarea, KomaNumberInput, KomaDialog, KomaPopover, KomaPagination, KomaAccordion, KomaAlert, KomaButton, KomaTabs } from '../src/index.js';

declare global {
  interface Window { extendedEvents: { id: string; type: string; detail?: unknown }[] }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/expanded-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-accordion') && customElements.get('koma-pagination'));
}

const initialValues = { category: 'animation', notes: '初始说明', frames: '12' };

async function values(page: Page): Promise<Record<string, FormDataEntryValue>> {
  return page.locator('#extended-form').evaluate(element => Object.fromEntries(new FormData(element as HTMLFormElement)));
}

test('new native form controls submit, emit once, and reset to their defaults', async ({ page }) => {
  await fixture(page);
  expect(await values(page)).toEqual(initialValues);
  const nativeTextareaInputs = await page.locator('#textarea').evaluateHandle(element => {
    const inputs: string[] = [];
    const textarea = element.shadowRoot!.querySelector('textarea')!;
    textarea.addEventListener('input', () => inputs.push(textarea.value));
    return inputs;
  });
  await page.locator('#select').getByRole('combobox').selectOption('interface');
  await page.locator('#textarea').getByRole('textbox').fill('一个新的想法\n和第二行');
  await page.locator('#number').getByRole('button', { name: '增加帧数' }).click();
  await page.locator('#extended-submit').getByRole('button').click();
  await expect(page.locator('#extended-output')).toHaveText(JSON.stringify({ category: 'interface', notes: '一个新的想法\n和第二行', frames: '13' }));
  const events = await page.evaluate(() => window.extendedEvents);
  for (const id of ['select', 'textarea', 'number']) {
    if (id !== 'textarea') expect(events.filter(event => event.id === id && event.type === 'input')).toHaveLength(1);
    expect(events.filter(event => event.id === id && event.type === 'change')).toHaveLength(1);
  }
  const textareaInputs = events.filter(event => event.id === 'textarea' && event.type === 'input');
  expect(textareaInputs).not.toEqual([]);
  expect(textareaInputs.map(event => event.detail)).toEqual((await nativeTextareaInputs.jsonValue()).map(value => ({ value })));
  await nativeTextareaInputs.dispose();
  await page.locator('#extended-reset').getByRole('button').click();
  await expect.poll(() => values(page)).toEqual(initialValues);
});

test('quiet property writes, numeric validity and live option updates are consumer-safe', async ({ page }) => {
  await fixture(page);
  await page.locator('#select').evaluate(element => (element as KomaSelect).value = 'interface');
  await page.locator('#textarea').evaluate(element => (element as KomaTextarea).value = '代码赋值');
  await page.locator('#number').evaluate(element => (element as KomaNumberInput).value = 24);
  expect(await values(page)).toEqual({ category: 'interface', notes: '代码赋值', frames: '24' });
  expect(await page.evaluate(() => window.extendedEvents)).toEqual([]);
  await expect(page.locator('#number').getByRole('button', { name: '增加帧数' })).toBeDisabled();
  await page.locator('#number').getByRole('spinbutton').fill('30');
  expect(await page.locator('#number').evaluate(element => (element as KomaNumberInput).validity.rangeOverflow)).toBe(true);
  await expect(page.locator('#number').getByRole('spinbutton')).toHaveValue('30');
  await page.locator('#select').evaluate(element => {
    const option = document.createElement('option');
    option.value = 'studio';
    option.textContent = '工作室';
    element.append(option);
  });
  await page.locator('#select').getByRole('combobox').selectOption('studio');
  expect((await values(page)).category).toBe('studio');
  await page.locator('#select').evaluate(element => (element as KomaSelect).value = 'locked');
  expect(await values(page)).not.toHaveProperty('category');
  await page.locator('#extended-reset').getByRole('button').click();
  await expect.poll(() => values(page)).toEqual(initialValues);
});

test('placeholder and external errors participate in form validity and descriptions', async ({ page }) => {
  await fixture(page);
  await page.locator('#select').getByRole('combobox').selectOption('');
  expect(await page.locator('#select').evaluate(element => (element as KomaSelect).validity.valueMissing)).toBe(true);
  await page.locator('#textarea').evaluate(element => element.setAttribute('error', '请补充原因。'));
  await expect(page.locator('#textarea').getByRole('textbox')).toHaveAccessibleDescription(/请补充原因/);
  expect(await page.locator('#textarea').evaluate(element => (element as KomaTextarea).validity.customError)).toBe(true);
  await page.locator('#extended-submit').getByRole('button').click();
  await expect(page.locator('#extended-output')).toHaveText('');
  const disabledForm = page.locator('#extended-disabled');
  await expect(disabledForm.getByRole('combobox')).toBeDisabled();
  await expect(disabledForm.getByRole('textbox')).toBeDisabled();
  await expect(disabledForm.getByRole('spinbutton')).toBeDisabled();
  expect(await disabledForm.evaluate(form => ({ valid: (form as HTMLFormElement).checkValidity(), entries: [...new FormData(form as HTMLFormElement)] }))).toEqual({ valid: true, entries: [] });
});

test('modal traps focus, preserves slotted content, returns results and honors cancelled Escape', async ({ page }) => {
  await fixture(page);
  const opener = page.locator('#open-modal').getByRole('button');
  await opener.click();
  const modal = page.locator('#modal');
  await expect(modal.getByRole('dialog', { name: '编辑项目' })).toBeVisible();
  await expect(modal.getByRole('dialog')).toHaveAccessibleDescription('保留所有内容并管理焦点。');
  await modal.getByRole('textbox').fill('保留这次输入');
  await modal.locator('#dialog-cancel').focus();
  await page.keyboard.press('Tab');
  await expect(modal.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(modal.locator('#dialog-cancel')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(modal.locator('#dialog-save')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(modal.getByRole('textbox')).toBeFocused();
  await modal.evaluate(element => element.addEventListener('cancel', event => event.preventDefault(), { once: true }));
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(modal.getByRole('textbox')).toHaveValue('保留这次输入');
  await modal.getByRole('button', { name: '应用本地修改' }).click();
  expect(await modal.evaluate(element => (element as KomaDialog).returnValue)).toBe('saved');
  const closes = await page.evaluate(() => window.extendedEvents.filter(event => event.id === 'modal' && event.type === 'close'));
  expect(closes).toHaveLength(2);
});

test('modal close control, reflected open state and reconnection keep real modal semantics', async ({ page }) => {
  await fixture(page);
  const modal = page.locator('#modal');
  await page.locator('#open-modal').getByRole('button').click();
  await modal.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(modal.getByRole('dialog')).toBeHidden();
  await modal.evaluate(element => (element as KomaDialog).open = true);
  await expect(modal.getByRole('dialog')).toBeVisible();
  await modal.evaluate(element => (element as KomaDialog).open = false);
  await expect(modal.getByRole('dialog')).toBeHidden();
  expect(await page.evaluate(() => window.extendedEvents.filter(event => event.id === 'modal' && event.type === 'close'))).toHaveLength(2);
  await modal.evaluate(element => (element as KomaDialog).open = true);
  await modal.evaluate(element => { const parent = element.parentElement!; element.remove(); parent.append(element); });
  await expect(modal.getByRole('dialog')).toBeVisible();
  expect(await modal.evaluate(element => element.shadowRoot!.querySelector('dialog')!.matches(':modal'))).toBe(true);
  await modal.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(modal.getByRole('dialog')).toBeHidden();
});

test('closing and reopening a presenting modal does not replay a stale close', async ({ page }) => {
  await fixture(page);
  const opener = page.locator('#open-modal').getByRole('button');
  const modal = page.locator('#modal');
  await opener.click();
  await modal.evaluate(async element => {
    const dialog = element as KomaDialog;
    dialog.close('first');
    dialog.showModal();
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
  });
  await expect(modal.getByRole('dialog')).toBeVisible();
  expect(await modal.evaluate(element => (element as KomaDialog).returnValue)).toBe('');
  expect(await modal.evaluate(element => element.shadowRoot!.querySelector('dialog')!.matches(':modal'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => window.extendedEvents.filter(event => event.id === 'modal' && event.type === 'close').map(event => event.detail))).toEqual([{ returnValue: 'first' }, { returnValue: '' }]);
});

test('popover reflects outside and Escape dismissal without stealing external focus', async ({ page }) => {
  await fixture(page);
  const trigger = page.locator('#popover-trigger');
  const surface = page.locator('#popover').getByRole('dialog', { name: '更多操作' });
  await trigger.click();
  await expect(surface).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#outside').click();
  await expect(surface).toBeHidden();
  await expect(page.locator('#outside')).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(surface).toBeVisible();
  await expect(page.locator('#popover-action')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await page.locator('#popover').evaluate(element => (element as KomaPopover).open)).toBe(false);
});

test('accordion single/multiple behavior preserves real inputs and skips disabled headings', async ({ page }) => {
  await fixture(page);
  const accordion = page.locator('#accordion');
  await accordion.getByRole('textbox', { name: '保留的输入' }).fill('修改后还在');
  await accordion.getByRole('button', { name: '第二项', exact: true }).click();
  await expect(accordion.getByRole('textbox')).toBeHidden();
  expect(await accordion.evaluate(element => (element as KomaAccordion).value)).toEqual(['second']);
  await accordion.getByRole('button', { name: '第一项', exact: true }).click();
  await expect(accordion.getByRole('textbox')).toHaveValue('修改后还在');
  await accordion.evaluate(element => element.setAttribute('multiple', ''));
  await accordion.getByRole('button', { name: '第二项', exact: true }).click();
  expect(await accordion.evaluate(element => (element as KomaAccordion).value)).toEqual(['first', 'second']);
  await expect(accordion.getByRole('button', { name: '锁定项', exact: true })).toBeDisabled();
  await accordion.getByRole('button', { name: '第一项', exact: true }).focus();
  await page.keyboard.press('End');
  await expect(accordion.getByRole('button', { name: '第二项', exact: true })).toBeFocused();
});

test('pagination respects item counts, boundaries, quiet properties and current-page focus', async ({ page }) => {
  await fixture(page);
  const pages = page.locator('#pagination');
  await expect(pages.getByRole('button', { name: '上一页', exact: true })).toBeDisabled();
  await pages.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(pages.getByRole('button', { name: '第 2 页', exact: true })).toHaveAttribute('aria-current', 'page');
  expect(await pages.evaluate(element => (element as KomaPagination).page)).toBe(2);
  await pages.evaluate(element => { const pages = element as KomaPagination; pages.page = 24; });
  await expect(pages.getByRole('button', { name: '下一页', exact: true })).toBeDisabled();
  await pages.evaluate(element => { const pages = element as KomaPagination; pages.total = 15; });
  expect(await pages.evaluate(element => (element as KomaPagination).page)).toBe(2);
  await pages.getByRole('button', { name: '第 1 页', exact: true }).click();
  await expect(pages.getByRole('button', { name: '第 1 页', exact: true })).toBeFocused();
  expect(await page.evaluate(() => window.extendedEvents.filter(event => event.id === 'pagination' && event.type === 'change'))).toHaveLength(2);
});

test('breadcrumb navigation keeps listeners and real list semantics after insertion', async ({ page }) => {
  await fixture(page);
  const crumbs = page.locator('#crumbs');
  await expect(crumbs.getByRole('navigation', { name: '项目路径' })).toBeVisible();
  await expect(crumbs.getByRole('listitem')).toHaveCount(3);
  await crumbs.getByRole('link', { name: '主页', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-home-clicked', 'yes');
  await expect(page).toHaveURL(/#home$/);
  await crumbs.evaluate(element => {
    const link = document.createElement('a');
    link.href = '#workspace';
    link.textContent = '工作区';
    element.insertBefore(link, element.lastElementChild);
  });
  await expect(crumbs.getByRole('listitem')).toHaveCount(4);
  await expect(crumbs.getByRole('link', { name: '工作区' })).toBeVisible();
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('当前项目');
});

test('display components expose meaningful fallback, dismissal and composable content', async ({ page }) => {
  await fixture(page);
  await page.route('**/missing-avatar.png', route => route.fulfill({ status: 404, body: '' }));
  await page.locator('#avatar').evaluate(element => element.setAttribute('src', '/missing-avatar.png'));
  await expect(page.locator('#avatar').getByRole('img', { name: 'Alex Kim' })).toHaveText('AK');
  await expect(page.getByText('待审阅', { exact: true })).toBeVisible();
  const alert = page.locator('#alert');
  await expect(alert.getByRole('alert')).toBeVisible();
  await expect(alert.getByRole('alert')).toMatchAriaSnapshot('- text: 请检查联系方式。');
  await alert.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(alert).toBeHidden();
  await alert.evaluate(element => (element as KomaAlert).show());
  await expect(alert.getByRole('alert')).toBeVisible();
  await page.locator('#card').evaluate(element => {
    const footer = document.createElement('span');
    footer.slot = 'footer';
    footer.textContent = '后来加入的页脚';
    element.append(footer);
  });
  await expect(page.locator('#card').getByRole('article')).toBeVisible();
  await expect(page.locator('#card').getByText('后来加入的页脚', { exact: true })).toBeVisible();
  await expect(page.locator('#card').getByText('内容不能因为增删页脚丢失。', { exact: true })).toBeVisible();
});

test('avatar swaps keep one accessible identity and recover from a broken image', async ({ page }) => {
  await fixture(page);
  await page.route('**/portrait.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><path fill="#345" d="M0 0h24v24H0z"/></svg>' }));
  await page.route('**/portrait-missing.png', route => route.fulfill({ status: 404, body: '' }));
  const avatar = page.locator('#avatar');
  await avatar.evaluate(element => { element.setAttribute('src', '/portrait.svg'); element.setAttribute('alt', 'Alex 的头像'); });
  await expect(avatar.locator('img')).toBeVisible();
  await expect(avatar.getByRole('img', { name: 'Alex 的头像' })).toHaveCount(1);
  await avatar.evaluate(element => { element.setAttribute('src', '/portrait-missing.png'); element.setAttribute('name', 'Casey Doe'); element.removeAttribute('alt'); });
  await expect(avatar.locator('img')).toBeHidden();
  await expect(avatar.getByRole('img', { name: 'Casey Doe' })).toHaveText('CD');
  await avatar.evaluate(element => element.setAttribute('src', '/portrait.svg'));
  await expect(avatar.locator('img')).toBeVisible();
  await expect(avatar.getByRole('img', { name: 'Casey Doe' })).toHaveCount(1);
});

test('loading buttons block activation, completion resets, and system motion overrides animated placeholders', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page);
  await expect(page.locator('#busy').getByRole('button')).toBeDisabled();
  await expect(page.locator('#busy').getByRole('button')).toHaveAttribute('aria-busy', 'true');
  const button = page.locator('#done');
  await button.getByRole('button').click();
  await expect(button).toContainText('已完成');
  await button.evaluate(element => (element as KomaButton).reset());
  await expect(button).not.toContainText('已完成');
  await expect(page.locator('#skeleton').getByRole('status')).toHaveAccessibleName('正在读取项目');
  expect(await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
});

test('disabled tabs are skipped and quiet selected property writes update the real panel', async ({ page }) => {
  await page.goto('/tests/fixture.html');
  const tabs = page.locator('#tabs');
  await tabs.locator('section').nth(1).evaluate(element => element.setAttribute('disabled', ''));
  await expect(tabs.getByRole('tab').nth(1)).toBeDisabled();
  await tabs.getByRole('tab').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab').nth(2)).toBeFocused();
  await tabs.evaluate(element => (element as KomaTabs).selected = 0);
  await expect(tabs.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('预览面板内容', { exact: true })).toBeVisible();
});

test('select picker handles keyboard selection and Escape without dismissing its modal', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.locator('#new-project').getByRole('button').click();
  const modal = page.locator('#project-dialog').getByRole('dialog');
  const select = page.locator('#project-form').getByRole('combobox');
  await select.click();
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
  await expect(select).toBeFocused();
  await expect(select).toHaveValue('draft');
  await select.click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(select).toHaveValue('active');
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(modal).toBeHidden();
});

for (const width of [1440, 390]) {
  test(`state explorer and real project composition work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 940 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const detailsButton = page.getByRole('button', { name: '探索 Input 的状态与用法', exact: true });
    await detailsButton.click();
    const details = page.locator('#component-details-dialog');
    await expect(details).toBeVisible();
    await details.getByRole('tab', { name: '校验错误' }).click();
    await expect(details.getByRole('textbox', { name: '联系邮箱' })).toHaveAttribute('aria-invalid', 'true');
    await expect(details.getByRole('textbox', { name: '联系邮箱' })).toHaveAccessibleDescription(/请输入有效的邮箱/);
    await details.getByRole('tab', { name: '只读与禁用' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(details.getByRole('tab', { name: '三种尺寸' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(detailsButton).toBeFocused();
    await page.getByRole('button', { name: '晴空蓝强调色' }).click();
    await expect(page.locator('#token-accent')).toHaveText('--koma-accent: #a9d5ff;');
    await page.getByLabel('选择预览密度').selectOption('compact');
    await page.locator('#new-project').getByRole('button').click();
    const projectForm = page.locator('#project-form');
    await projectForm.getByRole('textbox', { name: '项目名称', exact: true }).fill('新的动画研究');
    await projectForm.getByRole('textbox', { name: '一句话说明', exact: true }).fill('这段内容由实际表单创建。');
    await projectForm.getByRole('combobox').click();
    await projectForm.getByRole('option', { name: '制作中', exact: true }).click();
    await projectForm.getByRole('spinbutton').fill('30');
    await projectForm.getByRole('button', { name: '应用到本页' }).click();
    await expect(page.locator('#project-dialog').getByRole('dialog')).toBeHidden();
    const card = page.locator('#project-list koma-card').filter({ hasText: '新的动画研究' });
    await expect(card).toContainText('30 个关键帧');
    await expect(card).toContainText('制作中');
    await card.getByRole('button', { name: '编辑新的动画研究' }).click();
    await expect(projectForm.getByRole('textbox', { name: '项目名称', exact: true })).toHaveValue('新的动画研究');
    await projectForm.getByRole('textbox', { name: '项目名称', exact: true }).fill('已编辑的动画研究');
    await projectForm.getByRole('button', { name: '应用到本页' }).click();
    await expect(page.locator('#project-list')).toContainText('已编辑的动画研究');
    await page.locator('#project-filter').getByRole('combobox').selectOption('done');
    await expect(page.locator('#project-list')).not.toContainText('已编辑的动画研究');
    await expect(page.locator('#project-list')).toContainText('角色表情小集');
    await page.getByRole('button', { name: '查看骨架状态', exact: true }).click();
    await expect(page.locator('#project-list')).toBeHidden();
    await expect(page.locator('#project-skeleton')).toBeVisible();
    await page.getByRole('button', { name: '返回内容预览', exact: true }).click();
    await expect(page.locator('#project-list')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
