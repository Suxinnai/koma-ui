import { expect, test, type Page } from '@playwright/test';
import type { KomaInput, KomaSlider, KomaRadio, KomaRating, KomaProgress, KomaToast } from '../src/index.js';

declare global {
  interface Window { fixtureEvents: { id: string; type: string }[] }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/fixture.html');
  await page.waitForFunction(() => customElements.get('koma-rating') && customElements.get('koma-tooltip'));
}

async function formValues(page: Page, id = 'settings'): Promise<Record<string, FormDataEntryValue>> {
  return page.locator(`#${id}`).evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)));
}

const defaults = { email: 'hello@koma.dev', notifications: 'on', terms: 'on', volume: '35', plan: 'solo', rating: '3' };

test('native form values, user events, submit and reset stay in sync', async ({ page }) => {
  await fixture(page);
  expect(await formValues(page)).toEqual(defaults);
  await page.locator('#email').getByRole('textbox').fill('artist@koma.dev');
  await page.locator('#notifications').getByRole('switch').click();
  await page.locator('#volume').getByRole('slider').focus();
  await page.keyboard.press('ArrowRight');
  await page.locator('#plan').getByRole('radio', { name: '团队', exact: true }).check();
  await page.locator('#rating').getByRole('radio').nth(3).click();
  await page.locator('#submit').getByRole('button').click();
  await expect(page.locator('#submission')).toHaveText(JSON.stringify({ email: 'artist@koma.dev', terms: 'on', volume: '40', plan: 'team', rating: '4' }));
  const changes = await page.evaluate(() => window.fixtureEvents);
  expect(changes.filter(event => event.id === 'notifications' && event.type === 'change')).toHaveLength(1);
  expect(changes.filter(event => event.id === 'email' && event.type === 'input')).toHaveLength(1);
  expect(changes.filter(event => event.id === 'email' && event.type === 'change')).toHaveLength(1);
  await page.locator('#reset').getByRole('button').click();
  await expect.poll(() => formValues(page)).toEqual(defaults);
});

test('required validity and disabled fieldsets behave like native controls', async ({ page }) => {
  await fixture(page);
  await page.locator('#terms').getByRole('checkbox').uncheck();
  await page.locator('#submit').getByRole('button').click();
  await expect(page.locator('#submission')).toHaveText('');
  expect(await page.locator('#settings').evaluate(form => (form as HTMLFormElement).checkValidity())).toBe(false);
  await page.locator('#terms').getByRole('checkbox').check();
  await page.locator('#email').getByRole('textbox').fill('not-an-email');
  expect(await page.locator('#email').evaluate(element => (element as KomaInput).validity.typeMismatch)).toBe(true);
  await expect(page.locator('#disabled-input').getByRole('textbox')).toBeDisabled();
  await expect(page.locator('#disabled-switch').getByRole('switch')).toBeDisabled();
  expect(await formValues(page, 'disabled-form')).toEqual({});
  expect(await page.locator('#disabled-form').evaluate(form => (form as HTMLFormElement).checkValidity())).toBe(true);
  await page.locator('#disabled-form fieldset').evaluate(fieldset => (fieldset as HTMLFieldSetElement).disabled = false);
  await expect(page.locator('#disabled-input').getByRole('textbox')).toBeEnabled();
  expect(await page.locator('#disabled-form').evaluate(form => (form as HTMLFormElement).checkValidity())).toBe(false);
});

test('property writes preserve reset defaults and radio instances remain isolated', async ({ page }) => {
  await fixture(page);
  await page.locator('#email').evaluate(element => (element as KomaInput).value = 'updated@koma.dev');
  await page.locator('#volume').evaluate(element => (element as KomaSlider).value = 999);
  await page.locator('#rating').evaluate(element => (element as KomaRating).value = 999);
  await page.locator('#plan').evaluate(element => (element as KomaRadio).value = 'team');
  expect(await formValues(page)).toMatchObject({ email: 'updated@koma.dev', volume: '90', rating: '5', plan: 'team' });
  expect(await page.evaluate(() => window.fixtureEvents)).toEqual([]);
  await expect(page.locator('#isolated').getByRole('radio', { name: '独立个人' })).toBeChecked();
  await page.locator('#reset').getByRole('button').click();
  await expect.poll(() => formValues(page)).toEqual(defaults);
  await page.locator('#plan').evaluate(element => {
    const option = document.createElement('option');
    option.value = 'studio';
    option.textContent = '工作室';
    element.append(option);
  });
  await page.locator('#plan').getByRole('radio', { name: '工作室' }).check();
  expect(await formValues(page)).toMatchObject({ plan: 'studio' });
  await page.locator('#plan').evaluate(element => (element as KomaRadio).value = 'locked');
  expect(await formValues(page)).not.toHaveProperty('plan');
});

test('tabs, sliders and ratings support keyboard operation', async ({ page }) => {
  await fixture(page);
  const tabs = page.locator('#tabs').getByRole('tab');
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('代码面板内容', { exact: true })).toBeVisible();
  await expect(page.getByText('预览面板内容', { exact: true })).toBeHidden();
  await page.keyboard.press('End');
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await page.locator('#rating').getByRole('radio').nth(2).focus();
  await page.keyboard.press('ArrowRight');
  expect(await page.locator('#rating').evaluate(element => (element as KomaRating).value)).toBe(4);
  await page.keyboard.press('End');
  expect(await page.locator('#rating').evaluate(element => (element as KomaRating).value)).toBe(5);
  await page.locator('#volume').getByRole('slider').focus();
  await page.keyboard.press('End');
  expect(await page.locator('#volume').evaluate(element => (element as KomaSlider).value)).toBe(90);
});

test('progress completion, tooltip dismissal and persistent toast are observable', async ({ page }) => {
  await fixture(page);
  await page.locator('#progress').evaluate(element => {
    const progress = element as KomaProgress;
    progress.value = 100;
    progress.value = 100;
    progress.value = 140;
  });
  await expect(page.locator('#progress').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  expect(await page.evaluate(() => window.fixtureEvents.filter(event => event.type === 'complete'))).toHaveLength(1);
  await page.locator('#progress').evaluate(element => { const progress = element as KomaProgress; progress.reset(); progress.value = 100; });
  expect(await page.evaluate(() => window.fixtureEvents.filter(event => event.type === 'complete'))).toHaveLength(2);
  await page.locator('#show-toast').getByRole('button').click();
  await expect(page.locator('#toast').getByRole('status')).toContainText('偏好已保存');
  await page.locator('#toast').getByRole('button').click();
  await expect(page.locator('#toast').getByRole('status')).toBeHidden();
  const help = page.locator('#tooltip').getByRole('button', { name: '帮助' });
  await help.focus();
  await expect(page.locator('#tooltip').getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tooltip').getByRole('tooltip')).toBeHidden();
  await help.blur();
  await help.hover();
  await expect(page.locator('#tooltip').getByRole('tooltip')).toBeVisible();
});

test('a replacement toast cannot be hidden by the previous message timer', async ({ page }) => {
  await fixture(page);
  await page.clock.install();
  await page.locator('#toast').evaluate(element => (element as KomaToast).show('第一条', { duration: 150 }));
  await page.clock.runFor(80);
  await page.locator('#toast').evaluate(element => (element as KomaToast).show('第二条', { duration: 0 }));
  await page.clock.runFor(1000);
  await expect(page.locator('#toast').getByRole('status')).toContainText('第二条');
});

test('system reduced motion removes decoration without blocking state changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page);
  await page.locator('#notifications').getByRole('switch').click();
  await expect(page.locator('#notifications').getByRole('switch')).not.toBeChecked();
  await page.locator('#rating').getByRole('radio').nth(4).click();
  expect(await formValues(page)).toMatchObject({ rating: '5' });
  expect(await page.locator('canvas.koma-effects').count()).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
});

test('cancelled button actions do not submit forms', async ({ page }) => {
  await fixture(page);
  await page.locator('#submit').evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }));
  await page.locator('#submit').getByRole('button').click();
  await expect(page.locator('#submission')).toHaveText('');
  await page.locator('#submit').getByRole('button').click();
  await expect(page.locator('#submission')).toHaveText(JSON.stringify(defaults));
});

test('reconnecting a value control does not duplicate consumer events', async ({ page }) => {
  await fixture(page);
  await page.locator('#notifications').evaluate(element => {
    const parent = element.parentElement!;
    element.remove();
    parent.append(element);
  });
  await page.locator('#notifications').getByRole('switch').click();
  expect(await page.evaluate(() => window.fixtureEvents.filter(event => event.id === 'notifications' && event.type === 'change'))).toHaveLength(1);
  expect(await formValues(page)).not.toHaveProperty('notifications');
});

test('Enter submits a text control form unless the key is cancelled', async ({ page }) => {
  await fixture(page);
  await page.locator('#email').getByRole('textbox').fill('keyboard@koma.dev');
  await page.locator('#email').evaluate(element => element.addEventListener('keydown', event => event.preventDefault(), { once: true }));
  await page.locator('#email').getByRole('textbox').press('Enter');
  await expect(page.locator('#submission')).toHaveText('');
  await page.locator('#email').getByRole('textbox').press('Enter');
  await expect(page.locator('#submission')).toHaveText(JSON.stringify({ ...defaults, email: 'keyboard@koma.dev' }));
});

test.describe('touch input', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('tapping and dragging commit real form values', async ({ page }) => {
    await fixture(page);
    await page.locator('#notifications').getByRole('switch').tap();
    await expect(page.locator('#notifications').getByRole('switch')).not.toBeChecked();
    const range = page.locator('#volume').getByRole('slider');
    await range.scrollIntoViewIfNeeded();
    const box = (await range.boundingBox())!;
    const y = box.y + box.height / 2;
    const start = box.x + 12 + (35 - 10) / (90 - 10) * (box.width - 24);
    const end = box.x + box.width - 14;
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] });
    for (let step = 1; step <= 4; step++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start + (end - start) * step / 4, y }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    expect(Number((await formValues(page)).volume)).toBeGreaterThan(35);
    expect(await page.evaluate(() => window.fixtureEvents.filter(event => event.id === 'volume' && event.type === 'change'))).toHaveLength(1);
    const help = page.locator('#slotted-tooltip').getByRole('button', { name: '快捷键说明' });
    await help.tap();
    await expect(page.locator('#slotted-tooltip').getByRole('tooltip')).toBeVisible();
    await help.tap();
    await expect(page.locator('#slotted-tooltip').getByRole('tooltip')).toBeHidden();
  });
});

test('slotted tooltip targets retain their label and accessible description', async ({ page }) => {
  await fixture(page);
  const target = page.locator('#slotted-tooltip').getByRole('button', { name: '快捷键说明' });
  await expect(target).toHaveAccessibleDescription('按下斜杠可以搜索组件');
  await target.focus();
  await expect(page.locator('#slotted-tooltip').getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#slotted-tooltip').getByRole('tooltip')).toBeHidden();
  await expect(target).toBeFocused();
});

for (const width of [1440, 390]) {
  test(`gallery workflows stay usable at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 940 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    await page.locator('#hero-launch').getByRole('button').click();
    await expect(page.locator('#hero-status')).toContainText('第 1 次回应');
    expect(await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
    const search = page.getByRole('searchbox', { name: '搜索组件名称或用途' });
    await search.fill('tabs');
    await expect(page.locator('#component-tabs')).toBeVisible();
    await expect(page.locator('#component-button')).toBeHidden();
    await page.getByRole('button', { name: '反馈', exact: true }).click();
    await expect(page.locator('#empty-state')).toBeVisible();
    await page.getByRole('button', { name: '清除筛选' }).click();
    await expect(page.locator('#component-button')).toBeVisible();
    await expect(page.locator('#empty-state')).toBeHidden();
    const code = page.getByRole('button', { name: '查看 Tabs 的示例代码' });
    await code.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const snippet = page.getByRole('textbox', { name: '可复制的组件示例代码' });
    expect(await snippet.inputValue()).toContain('<koma-tabs');
    await page.getByRole('button', { name: '复制代码' }).click();
    await expect(page.locator('#copy-status')).toContainText('已复制');
    // Windows clipboard text uses CRLF; textarea values are normalized to LF.
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(copied).toBe(await snippet.inputValue());
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(code).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel('选择外观').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('gallery form reads real values and its labelled progress demo completes', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  const form = page.locator('#preferences-form');
  await form.getByRole('textbox', { name: '怎么称呼你 *', exact: true }).fill('原画师');
  await form.getByRole('textbox', { name: '邮箱（选填）' }).fill('artist@koma.dev');
  await form.getByRole('switch').click();
  await form.getByRole('radio', { name: '一起创作' }).check();
  await form.getByRole('slider').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await form.locator('koma-rating').getByRole('radio').nth(4).click();
  await form.getByRole('checkbox').uncheck();
  await form.getByRole('button', { name: '读取表单数据' }).click();
  await expect(async () => {
    expect(Object.fromEntries(JSON.parse(await page.locator('#form-data').innerText()))).toEqual({ nickname: '原画师', email: 'artist@koma.dev', workspace: 'team', energy: '5', feeling: '5' });
  }).toPass({ timeout: 3_000 });
  await form.getByRole('button', { name: '恢复默认' }).click();
  await expect(form.getByRole('textbox', { name: '怎么称呼你 *', exact: true })).toHaveValue('小可');
  await expect(form.getByRole('switch')).toBeChecked();
  await expect(page.locator('#form-data')).toContainText('已恢复初始偏好');
  await page.clock.install();
  const run = page.locator('#run-progress').getByRole('button');
  await run.click();
  await expect(run).toBeDisabled();
  await page.clock.runFor(1800);
  await expect(page.locator('#demo-progress').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('#status-progress')).toContainText('complete');
  await expect(run).toBeEnabled();
  await page.locator('#reset-progress').click();
  await expect(page.locator('#demo-progress').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
});

test('denied clipboard access exposes a usable manual-copy fallback', async ({ page, context }) => {
  await context.grantPermissions([], { origin: 'http://127.0.0.1:4173' });
  await page.goto('/');
  await page.getByRole('button', { name: '查看 Input 的示例代码' }).click();
  await page.getByRole('button', { name: '复制代码' }).click();
  await expect(page.locator('#copy-status')).toContainText('未能写入剪贴板');
  const code = page.getByRole('textbox', { name: '可复制的组件示例代码' });
  await expect(code).toBeFocused();
  expect(await code.evaluate(element => {
    const textarea = element as HTMLTextAreaElement;
    return textarea.selectionStart === 0 && textarea.selectionEnd === textarea.value.length;
  })).toBe(true);
});
