import { expect, test, type Page } from '@playwright/test';
import type { KomaTimePicker } from '../src/index.js';

declare global {
  interface Window { timePanelEvents: { id: string; type: string }[] }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/time-panel-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-time-picker'));
}

async function open(page: Page, id = 'time'): Promise<void> {
  await page.locator(`#${id} .picker-trigger`).click();
  await expect(page.locator(`#${id} .picker-panel`)).toBeVisible();
}

async function choose(page: Page, id: string, part: string, value: string): Promise<void> {
  await page.locator(`#${id} [data-time-part="${part}"][data-time-value="${Number(value)}"]`).click();
}

async function value(page: Page, id: string): Promise<string> {
  return page.locator(`#${id}`).evaluate(element => (element as KomaTimePicker).value);
}

test('paper panel drafts independently and Apply commits once with native form value', async ({ page }) => {
  await fixture(page);
  await open(page);
  await expect(page.locator('#time [data-time-part="hour"][aria-selected="true"]')).toBeInViewport();
  await expect(page.locator('#time [data-time-part="minute"][aria-selected="true"]')).toBeInViewport();
  await choose(page, 'time', 'hour', '10');
  await choose(page, 'time', 'minute', '15');
  await expect(page.locator('#time input[type=time]')).toHaveValue('09:30');
  await expect(page.locator('#time .time-preview')).toHaveText('10:15');
  expect(await page.locator('#time-form').evaluate(form => [...new FormData(form as HTMLFormElement).entries()])).toContainEqual(['meeting', '09:30']);
  await page.locator('#time [data-time-apply]').click();
  expect(await value(page, 'time')).toBe('10:15');
  expect(await page.locator('#time-form').evaluate(form => [...new FormData(form as HTMLFormElement).entries()])).toContainEqual(['meeting', '10:15']);
  expect((await page.evaluate(() => window.timePanelEvents)).filter(event => event.id === 'time')).toEqual([{ id: 'time', type: 'input' }, { id: 'time', type: 'change' }]);
});

test('cancel, Escape, outside dismissal and same-value Apply do not commit', async ({ page }) => {
  await fixture(page);
  await open(page);
  await choose(page, 'time', 'hour', '11');
  await page.locator('#time [data-picker-close]').click();
  expect(await value(page, 'time')).toBe('09:30');
  await expect(page.locator('#time .picker-trigger')).toBeFocused();
  await open(page);
  await choose(page, 'time', 'hour', '12');
  await page.keyboard.press('Escape');
  expect(await value(page, 'time')).toBe('09:30');
  await open(page);
  await choose(page, 'time', 'hour', '09');
  await choose(page, 'time', 'minute', '30');
  await page.locator('#time [data-time-apply]').click();
  expect(await page.evaluate(() => window.timePanelEvents)).toEqual([]);
  await open(page);
  await page.locator('body').click({ position: { x: 4, y: 4 } });
  expect(await value(page, 'time')).toBe('09:30');
  expect(await page.evaluate(() => window.timePanelEvents)).toEqual([]);
});

test('native min/max, step, and overnight range govern Apply without blocking draft choices', async ({ page }) => {
  await fixture(page);
  await open(page);
  await choose(page, 'time', 'minute', '31');
  await expect(page.locator('#time [data-time-apply]')).toBeDisabled();
  await expect(page.locator('#time [data-time-part="hour"][data-time-value="10"]')).toBeEnabled();
  await choose(page, 'time', 'minute', '30');
  await expect(page.locator('#time [data-time-apply]')).toBeEnabled();
  await choose(page, 'time', 'hour', '08');
  await expect(page.locator('#time [data-time-apply]')).toBeDisabled();
  await choose(page, 'time', 'hour', '19');
  await expect(page.locator('#time [data-time-apply]')).toBeDisabled();
  await page.locator('#time [data-picker-close]').click();

  await open(page, 'overnight');
  await choose(page, 'overnight', 'hour', '23');
  await choose(page, 'overnight', 'minute', '30');
  await expect(page.locator('#overnight [data-time-apply]')).toBeEnabled();
  await choose(page, 'overnight', 'hour', '12');
  await expect(page.locator('#overnight [data-time-apply]')).toBeDisabled();
  await choose(page, 'overnight', 'hour', '01');
  await expect(page.locator('#overnight [data-time-apply]')).toBeEnabled();
  await choose(page, 'overnight', 'hour', '03');
  await expect(page.locator('#overnight [data-time-apply]')).toBeDisabled();
});

test('seconds and millisecond precision remain exact, including step any', async ({ page }) => {
  await fixture(page);
  await open(page, 'seconds');
  await expect(page.locator('#seconds [data-column="second"]')).toBeVisible();
  await choose(page, 'seconds', 'second', '57');
  await page.locator('#seconds [data-time-apply]').click();
  expect(await value(page, 'seconds')).toBe('12:34:57');

  await open(page, 'fraction');
  await expect(page.locator('#fraction #time-millisecond')).toBeVisible();
  await expect(page.locator('#fraction #time-millisecond')).toHaveValue('500');
  await page.locator('#fraction #time-millisecond').fill('000');
  await page.locator('#fraction [data-time-apply]').click();
  expect(await value(page, 'fraction')).toBe('12:34:56.000');

  await open(page, 'any');
  await page.locator('#any #time-millisecond').fill('123');
  await page.locator('#any [data-time-apply]').click();
  expect(await value(page, 'any')).toBe('08:15:00.123');
});

test('clear, reset, disabled and readonly preserve form-control behavior', async ({ page }) => {
  await fixture(page);
  await open(page);
  await page.locator('#time [data-time-clear]').click();
  expect(await value(page, 'time')).toBe('');
  expect(await page.locator('#time-form').evaluate(form => [...new FormData(form as HTMLFormElement).entries()])).toContainEqual(['meeting', '']);
  await page.locator('#reset').click();
  await expect(page.locator('#time input[type=time]')).toHaveValue('09:30');
  await expect(page.locator('#disabled .picker-trigger')).toBeDisabled();
  await expect(page.locator('#disabled .picker-panel')).toBeHidden();
  await expect(page.locator('#readonly .picker-trigger')).toBeDisabled();
  await expect(page.locator('#readonly .picker-panel')).toBeHidden();
});

test('parent modal Escape stays isolated, outside dismissal retains outside focus, and popup fits narrow viewport', async ({ page }) => {
  await fixture(page);
  await page.locator('#parent').evaluate(dialog => (dialog as HTMLDialogElement).showModal());
  await open(page, 'nested');
  await page.keyboard.press('Escape');
  await expect(page.locator('#nested .picker-panel')).toBeHidden();
  await expect(page.locator('#parent')).toBeVisible();
  await page.locator('#parent').evaluate(dialog => (dialog as HTMLDialogElement).close());
  await page.setViewportSize({ width: 390, height: 844 });

  await open(page, 'bounded');
  const bounds = await page.locator('#bounded .picker-panel').evaluate(panel => {
    const rect = panel.getBoundingClientRect();
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width };
  });
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  expect(bounds.bottom).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
  await page.locator('#bounded [data-picker-close]').click();
  await page.locator('#parent').evaluate(dialog => (dialog as HTMLDialogElement).showModal());
  await page.locator('#parent-inside').focus();
  await open(page, 'nested');
  await page.locator('#parent-inside').click();
  await expect(page.locator('#parent-inside')).toBeFocused();
  expect(await value(page, 'nested')).toBe('14:00');
});

test('motion off and reduced motion do not delay native values or picker interaction', async ({ page }) => {
  await fixture(page);
  await page.locator('#time').evaluate(element => element.setAttribute('motion', 'off'));
  await open(page);
  await choose(page, 'time', 'hour', '10');
  await page.locator('#time [data-time-apply]').click();
  expect(await value(page, 'time')).toBe('10:30');
  expect(await page.locator('#time').evaluate(element => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'seconds');
  await choose(page, 'seconds', 'second', '57');
  await page.locator('#seconds [data-time-apply]').click();
  expect(await page.locator('#seconds').evaluate(element => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
  expect(await value(page, 'seconds')).toBe('12:34:57');
});
