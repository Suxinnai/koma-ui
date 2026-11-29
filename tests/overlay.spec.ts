import { expect, test, type Page } from '@playwright/test';
import type { KomaDrawer } from '../src/components/drawer.js';
import type { KomaPopconfirm } from '../src/components/popconfirm.js';

declare global {
  interface Window {
    overlayEvents: { id: string; type: string; detail?: unknown }[];
    overlayMotion: (level: 'full' | 'subtle' | 'off') => void;
  }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/overlay-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-drawer') && customElements.get('koma-popconfirm'));
}

async function eventCount(page: Page, id: string, type: string): Promise<number> {
  return page.evaluate(({ id, type }) => window.overlayEvents.filter(event => event.id === id && event.type === type).length, { id, type });
}

test('drawer inherits native modal focus, cancel and return values without replacing content', async ({ page }) => {
  await fixture(page);
  const drawer = page.locator('#drawer');
  const opener = page.locator('#open-drawer');
  const close = drawer.getByRole('button', { name: '关闭', exact: true });
  await opener.click();
  await expect(drawer.getByRole('dialog', { name: '编辑本地说明' })).toBeVisible();
  await expect(drawer.getByRole('dialog')).toHaveAccessibleDescription('保留输入与焦点。');
  expect(await drawer.evaluate(element => element.shadowRoot!.querySelector('dialog')!.matches(':modal'))).toBe(true);
  await drawer.locator('#drawer-input').fill('修改后的说明');
  await expect(page.locator('body')).toHaveAttribute('data-drawer-edited', 'yes');
  await drawer.locator('#drawer-cancel').focus();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(drawer.locator('#drawer-cancel')).toBeFocused();
  await drawer.evaluate(element => element.addEventListener('cancel', event => event.preventDefault(), { once: true }));
  await page.keyboard.press('Escape');
  await expect(drawer.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await eventCount(page, 'drawer', 'cancel')).toBe(2);
  expect(await eventCount(page, 'drawer', 'close')).toBe(1);
  await opener.click();
  await expect(drawer.locator('#drawer-input')).toHaveValue('修改后的说明');
  await drawer.locator('#drawer-save').click();
  expect(await drawer.evaluate(element => (element as KomaDrawer).returnValue)).toBe('local-choice');
  await expect(opener).toBeFocused();
  expect(await eventCount(page, 'drawer', 'close')).toBe(2);
});

test('drawer closes immediately, cancels motion and ignores stale native close after reopening', async ({ page }) => {
  await fixture(page);
  const drawer = page.locator('#drawer');
  await page.locator('#open-drawer').click();
  expect(await drawer.evaluate(element => {
    const drawer = element as KomaDrawer;
    drawer.setAttribute('motion', 'off');
    const count = drawer.shadowRoot!.getAnimations().length;
    drawer.close('first');
    const closed = !drawer.shadowRoot!.querySelector('dialog')!.open;
    drawer.showModal();
    return { count, closed };
  })).toEqual({ count: 0, closed: true });
  await drawer.evaluate(async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
  });
  await expect(drawer.getByRole('dialog')).toBeVisible();
  expect(await drawer.evaluate(element => (element as KomaDrawer).returnValue)).toBe('');
  await drawer.evaluate(element => { const parent = element.parentElement!; element.remove(); parent.append(element); });
  await expect(drawer.getByRole('dialog')).toBeVisible();
  await drawer.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(drawer.getByRole('dialog')).toBeHidden();
  expect(await eventCount(page, 'drawer', 'close')).toBe(2);
});

for (const width of [390, 1280]) {
  for (const direction of ['ltr', 'rtl']) {
    test(`drawer placements remain bounded and logical at ${width}px ${direction}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 });
      await fixture(page);
      const drawer = page.locator('#drawer');
      await drawer.evaluate((element, direction) => { element.setAttribute('dir', direction); element.setAttribute('motion', 'off'); }, direction);
      await page.locator('#open-drawer').click();
      for (const placement of ['start', 'end', 'top', 'bottom'] as const) {
        await drawer.evaluate((element, placement) => { (element as KomaDrawer).placement = placement; }, placement);
        const bounds = await drawer.getByRole('dialog').boundingBox();
        expect(bounds).not.toBeNull();
        expect(bounds!.x).toBeGreaterThanOrEqual(-1);
        expect(bounds!.y).toBeGreaterThanOrEqual(-1);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
        expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(721);
        if (placement === 'start' || placement === 'end') {
          const left = (placement === 'start') === (direction === 'ltr');
          expect(left ? bounds!.x : width - bounds!.x - bounds!.width).toBeCloseTo(0, 0);
          expect(bounds!.height).toBeCloseTo(720, 0);
        } else {
          expect(bounds!.width).toBeCloseTo(width, 0);
          expect(placement === 'top' ? bounds!.y : 720 - bounds!.y - bounds!.height).toBeCloseTo(0, 0);
        }
      }
      expect(await drawer.evaluate(element => {
        const body = element.shadowRoot!.querySelector<HTMLElement>('.body')!;
        body.scrollTop = body.scrollHeight;
        return body.scrollTop > 0 && body.scrollHeight > body.clientHeight;
      })).toBe(true);
      await page.keyboard.press('Escape');
      await expect(page.locator('#open-drawer')).toBeFocused();
    });
  }
}

test('popconfirm confirms intent exactly once and preventDefault keeps it open without changing inputs', async ({ page }) => {
  await fixture(page);
  const confirmation = page.locator('#confirmation');
  const trigger = page.locator('#confirm-trigger');
  const surface = confirmation.getByRole('dialog', { name: '确认本地说明？' });
  await page.locator('body').evaluate(element => { (element as HTMLElement).dataset.holdConfirmation = 'yes'; });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(surface).toBeVisible();
  await expect(surface).toHaveAccessibleDescription('只有调用方决定是否修改说明。');
  await expect(confirmation.getByRole('button', { name: '保持原样' })).toBeFocused();
  await confirmation.getByRole('textbox').fill('尚未提交的编辑');
  await confirmation.getByRole('button', { name: '确认选择' }).click();
  await expect(surface).toBeVisible();
  expect(await eventCount(page, 'confirmation', 'confirm')).toBe(1);
  await expect(page.locator('#local-result')).toHaveText('尚未确认');
  await confirmation.getByRole('button', { name: '保持原样' }).click();
  await expect(surface).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await eventCount(page, 'confirmation', 'cancel')).toBe(1);
  await trigger.click();
  await expect(confirmation.getByRole('textbox')).toHaveValue('尚未提交的编辑');
  await page.locator('body').evaluate(element => { delete (element as HTMLElement).dataset.holdConfirmation; });
  await confirmation.getByRole('button', { name: '确认选择' }).click();
  await expect(surface).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator('#local-result')).toHaveText('调用方记录了本地确认');
  expect(await eventCount(page, 'confirmation', 'confirm')).toBe(2);
  expect(await eventCount(page, 'confirmation', 'toggle')).toBe(4);
});

test('popconfirm outside dismissal preserves external focus and Escape returns trigger', async ({ page }) => {
  await fixture(page);
  const confirmation = page.locator('#confirmation');
  const trigger = page.locator('#confirm-trigger');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#outside').click();
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#outside')).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(confirmation.getByRole('button', { name: '保持原样' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await eventCount(page, 'confirmation', 'confirm')).toBe(0);
  expect(await eventCount(page, 'confirmation', 'cancel')).toBe(0);
  expect(await eventCount(page, 'confirmation', 'toggle')).toBe(4);
});

test('popconfirm loading, disabled, reconnect and live motion policy preserve the native lifecycle', async ({ page }) => {
  await fixture(page);
  const confirmation = page.locator('#confirmation');
  const trigger = page.locator('#confirm-trigger');
  await confirmation.evaluate(element => { (element as KomaPopconfirm).loading = true; });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(confirmation.getByRole('dialog')).toHaveAttribute('aria-busy', 'true');
  await expect(confirmation.getByRole('button', { name: '确认选择' })).toBeDisabled();
  await expect(confirmation.getByRole('button', { name: '保持原样' })).toBeFocused();
  expect(await confirmation.evaluate(element => {
    element.setAttribute('motion', 'off');
    return element.shadowRoot!.getAnimations().length;
  })).toBe(0);
  await confirmation.getByRole('button', { name: '保持原样' }).click();
  await confirmation.evaluate(element => { (element as KomaPopconfirm).disabled = true; });
  await trigger.click();
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  await confirmation.evaluate(element => {
    const confirmation = element as KomaPopconfirm;
    confirmation.disabled = false;
    confirmation.loading = false;
    confirmation.show();
    const parent = element.parentElement!;
    element.remove();
    parent.append(element);
  });
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(confirmation.getByRole('dialog')).toBeVisible();
  await confirmation.getByRole('button', { name: '确认选择' }).click();
  expect(await eventCount(page, 'confirmation', 'confirm')).toBe(1);
  expect(await eventCount(page, 'confirmation', 'cancel')).toBe(1);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  const ordinary = page.locator('#ordinary');
  await ordinary.getByRole('button', { name: '普通触发器' }).focus();
  await page.keyboard.press('Enter');
  await expect(ordinary.getByRole('button', { name: '确认', exact: true })).toBeFocused();
  await ordinary.evaluate(element => (element as KomaPopconfirm).disabled = true);
  await expect(ordinary.getByRole('button', { name: '确认', exact: true })).toBeDisabled();
  await expect(ordinary.getByRole('button', { name: '取消', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(ordinary.getByRole('dialog')).toBeHidden();
});

test('system reduced motion keeps both overlays immediate and mobile popconfirm inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page);
  const drawer = page.locator('#drawer');
  await page.locator('#open-drawer').click();
  expect(await drawer.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(drawer.getByRole('dialog')).toBeHidden();
  const confirmation = page.locator('#confirmation');
  await page.locator('#confirm-trigger').click();
  expect(await confirmation.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  const bounds = await confirmation.getByRole('dialog').boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(11);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(379);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(709);
  await page.keyboard.press('Escape');
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#confirm-trigger')).toBeFocused();
});

test('popconfirm owns its decision note and button contrast while preserving consumer nodes', async ({ page }) => {
  await fixture(page);
  const confirmation = page.locator('#confirmation');
  await page.locator('#confirm-trigger').click();
  expect(await confirmation.evaluate(element => {
    const root = element.shadowRoot!;
    const mark = root.querySelector('.decision-mark');
    const confirm = root.querySelector<HTMLButtonElement>('[part="confirm"]')!;
    const cancel = root.querySelector<HTMLButtonElement>('[part="cancel"]')!;
    const input = element.querySelector<HTMLInputElement>('input')!;
    const surface = root.querySelector<HTMLElement>('.surface')!;
    const initial = {
      localMark: mark?.getAttribute('aria-hidden') === 'true',
      nativeButtons: confirm.type === 'button' && cancel.type === 'button',
      dangerContrast: getComputedStyle(confirm).color !== getComputedStyle(confirm).backgroundColor,
      composedActions: getComputedStyle(confirm).boxShadow !== 'none' && getComputedStyle(cancel).borderTopStyle === 'solid',
    };
    element.setAttribute('heading', '<b>仅作为文本</b>');
    element.setAttribute('confirm-label', '<i>保留文本</i>');
    element.setAttribute('size', 'sm');
    element.setAttribute('dir', 'rtl');
    element.style.setProperty('--koma-ink', '#f4f5ed');
    element.style.setProperty('--koma-paper', '#202820');
    element.style.setProperty('--koma-accent-ink', '#172016');
    element.removeAttribute('danger');
    const swatch = document.createElement('span');
    swatch.style.color = 'var(--_on-accent)';
    root.append(swatch);
    const accentContrast = getComputedStyle(confirm).color === getComputedStyle(swatch).color;
    swatch.remove();
    return {
      ...initial,
      accentContrast,
      nodeRetained: input === element.querySelector('input'),
      plainHeading: root.querySelector('h2 span')!.textContent === '<b>仅作为文本</b>' && !root.querySelector('h2 b'),
      plainLabel: confirm.textContent === '<i>保留文本</i>' && !confirm.querySelector('i'),
      markRetained: mark === root.querySelector('.decision-mark'),
      compactBounded: surface.getBoundingClientRect().width <= 320,
      noInnerOverflow: surface.scrollWidth <= surface.clientWidth,
    };
  })).toEqual({ localMark: true, nativeButtons: true, dangerContrast: true, composedActions: true, accentContrast: true, nodeRetained: true, plainHeading: true, plainLabel: true, markRetained: true, compactBounded: true, noInnerOverflow: true });
  await confirmation.getByRole('textbox').fill('原节点上的监听仍然存在');
  await confirmation.getByRole('button', { name: '保持原样' }).click();
  await expect(confirmation.getByRole('dialog')).toBeHidden();
  expect(await eventCount(page, 'confirmation', 'cancel')).toBe(1);
});

test('sheet reveal and local decision ink stop on live policy cutovers without delaying dismissal', async ({ page }) => {
  await fixture(page);
  const drawer = page.locator('#drawer');
  await drawer.evaluate(element => element.style.setProperty('--koma-motion-rate', '.15'));
  await page.locator('#open-drawer').click();
  expect(await drawer.evaluate(element => element.shadowRoot!.getAnimations().length)).toBeGreaterThan(0);
  expect(await drawer.evaluate(element => { window.overlayMotion('subtle'); return element.shadowRoot!.getAnimations().length; })).toBe(0);
  await drawer.evaluate(element => (element as KomaDrawer).close());
  await page.locator('#open-drawer').click();
  expect(await drawer.evaluate(element => {
    const root = element.shadowRoot!;
    return root.getAnimations().every(animation => (animation.effect as KeyframeEffect).target === root.querySelector('dialog'));
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(drawer.getByRole('dialog')).toBeHidden();
  await page.evaluate(() => window.overlayMotion('full'));
  const ordinary = page.locator('#ordinary');
  await ordinary.evaluate(element => element.style.setProperty('--koma-motion-rate', '.15'));
  await ordinary.getByRole('button', { name: '普通触发器' }).click();
  const confirm = ordinary.getByRole('button', { name: '确认', exact: true });
  await confirm.dispatchEvent('pointerdown', { button: 0 });
  expect(await ordinary.evaluate(element => element.shadowRoot!.getAnimations().some(animation => ((animation.effect as KeyframeEffect).target as Element).classList.contains('press-ink')))).toBe(true);
  expect(await ordinary.evaluate(element => { window.overlayMotion('subtle'); return element.shadowRoot!.getAnimations().length; })).toBe(0);
  await confirm.dispatchEvent('pointerdown', { button: 0 });
  expect(await ordinary.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(1);
  expect(await ordinary.evaluate(element => { window.overlayMotion('off'); return element.shadowRoot!.getAnimations().length; })).toBe(0);
  await confirm.dispatchEvent('pointerdown', { button: 0 });
  expect(await ordinary.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await page.evaluate(() => window.overlayMotion('full'));
  await confirm.dispatchEvent('pointerdown', { button: 0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => ordinary.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await ordinary.evaluate(element => { const parent = element.parentElement!; element.remove(); parent.append(element); });
  await expect(ordinary.getByRole('dialog')).toBeHidden();
  await ordinary.getByRole('button', { name: '普通触发器' }).click();
  expect(await ordinary.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await ordinary.getByRole('button', { name: '确认', exact: true }).click();
  await expect(ordinary.getByRole('dialog')).toBeHidden();
  expect(await eventCount(page, 'ordinary', 'confirm')).toBe(1);
});
