import { expect, test, type Page } from '@playwright/test';
import type { KomaDatePicker, KomaDialog } from '../src/index.js';

declare global {
  interface Window {
    datePanelReady: boolean;
    datePanelEvents: { id: string; type: string; value: string }[];
  }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/date-panel-fixture.html');
  await page.waitForFunction(() => window.datePanelReady);
}

async function state(page: Page): Promise<{ value: string; entries: [string, FormDataEntryValue][]; events: typeof window.datePanelEvents }> {
  return page.locator('#date').evaluate(element => ({
    value: (element as KomaDatePicker).value,
    entries: [...new FormData(document.querySelector<HTMLFormElement>('#date-form')!)],
    events: window.datePanelEvents,
  }));
}

test('trigger opens a real accessible six-week grid and commits the native ISO value once', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  const trigger = date.locator('.picker-trigger');
  const panel = date.locator('#picker-panel');
  await expect(date.locator('input[type=date]')).toHaveAccessibleName('Delivery date');
  await trigger.click();
  await expect(panel).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(date.getByRole('grid')).toHaveAccessibleName('November 2026');
  await expect(date.getByRole('columnheader')).toHaveCount(7);
  await expect(date.locator('tbody [role=row]')).toHaveCount(6);
  await expect(date.getByRole('gridcell')).toHaveCount(42);
  await expect(date.locator('.calendar-day[tabindex="0"]')).toHaveCount(1);
  await expect(date.locator('[data-date="2026-11-20"]')).toBeFocused();
  await expect(date.locator('[data-date="2026-11-20"]')).toHaveAccessibleName('Friday, November 20, 2026');
  await expect(date.locator('[role=gridcell][aria-selected=true]')).toHaveText('20');
  await date.locator('[data-date="2026-11-23"]').click();
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await state(page)).toEqual({
    value: '2026-11-23', entries: [['date', '2026-11-23']],
    events: [{ id: 'date', type: 'input', value: '2026-11-23' }, { id: 'date', type: 'change', value: '2026-11-23' }],
  });
  await expect(page.locator('#submissions')).toHaveText('0');
});

test('same date is quiet; unavailable range and step days stay readable but cannot commit', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').click();
  await date.locator('[data-date="2026-11-20"]').click();
  expect((await state(page)).events).toEqual([]);
  await date.evaluate(element => {
    element.setAttribute('min', '2026-11-20');
    element.setAttribute('max', '2026-11-30');
    element.setAttribute('step', '2');
  });
  await date.locator('.picker-trigger').click();
  const unavailable = date.locator('[data-date="2026-11-21"]');
  await expect(unavailable).toHaveAttribute('aria-disabled', 'true');
  await unavailable.click({ force: true });
  await expect(unavailable).toBeFocused();
  await unavailable.press('Enter');
  await unavailable.press('Space');
  await expect(date.locator('#picker-panel')).toBeVisible();
  expect((await state(page)).value).toBe('2026-11-20');
  expect((await state(page)).events).toEqual([]);
  expect(await date.evaluate(element => {
    const native = element.shadowRoot!.querySelector('input')!;
    const probe = native.cloneNode() as HTMLInputElement;
    probe.setCustomValidity('');
    return [...element.shadowRoot!.querySelectorAll<HTMLButtonElement>('[data-date]')].every(button => {
      probe.value = button.dataset.date!;
      const allowed = Boolean(probe.value) && probe.validity.valid;
      return button.getAttribute('aria-disabled') === String(!allowed);
    });
  })).toBe(true);
  await date.locator('[data-date="2026-11-19"]').focus();
  await date.locator('[data-date="2026-11-19"]').press('Enter');
  expect((await state(page)).events).toEqual([]);
  await date.locator('[data-date="2026-11-22"]').click();
  expect((await state(page)).entries).toEqual([['date', '2026-11-22']]);
  expect((await state(page)).events.map(event => event.type)).toEqual(['input', 'change']);
});

test('native value step base and external custom errors never produce fake selections', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.evaluate(element => {
    element.removeAttribute('min');
    element.removeAttribute('max');
    element.setAttribute('step', '3');
    element.setAttribute('error', 'Please verify this date.');
  });
  await date.locator('.picker-trigger').click();
  await expect(date.locator('[data-date="2026-11-21"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(date.locator('[data-date="2026-11-23"]')).toHaveAttribute('aria-disabled', 'false');
  await date.locator('[data-date="2026-11-23"]').click();
  expect((await state(page)).entries).toEqual([['date', '2026-11-23']]);
  expect(await date.evaluate(element => (element as KomaDatePicker).validity.customError)).toBe(true);
  expect((await state(page)).events.map(event => event.type)).toEqual(['input', 'change']);
});

test('native keyboard shortcuts open the popup and civil navigation keeps roving focus without committing', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').focus();
  await date.locator('.picker-trigger').press('ArrowDown');
  await expect(date.locator('[data-date="2026-11-20"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(date.locator('[data-date="2026-11-21"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(date.locator('[data-date="2026-11-28"]')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await expect(date.locator('[data-date="2026-11-20"]')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(date.locator('[data-date="2026-11-15"]')).toBeFocused();
  await page.keyboard.press('End');
  await expect(date.locator('[data-date="2026-11-21"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(date.locator('.picker-trigger')).toBeFocused();
  await date.locator('input').focus();
  await date.locator('input').press('Alt+ArrowDown');
  await expect(date.locator('#picker-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await date.locator('input').focus();
  await date.locator('input').press('F4');
  await expect(date.locator('#picker-panel')).toBeVisible();
  expect((await state(page)).events).toEqual([]);
});

test('month and year keys handle leap days while large step gaps never trap month navigation', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.evaluate(element => {
    element.removeAttribute('min');
    element.removeAttribute('max');
    (element as KomaDatePicker).value = '2024-01-31';
  });
  await date.locator('.picker-trigger').click();
  await page.keyboard.press('PageDown');
  await expect(date.getByRole('grid')).toHaveAccessibleName('February 2024');
  await expect(date.locator('[data-date="2024-02-29"]')).toBeFocused();
  await page.keyboard.press('PageUp');
  await expect(date.locator('[data-date="2024-01-29"]')).toBeFocused();
  await page.keyboard.press('Alt+PageDown');
  await expect(date.locator('[data-date="2025-01-29"]')).toBeFocused();
  await page.keyboard.press('Alt+PageUp');
  await page.keyboard.press('Enter');
  expect((await state(page)).entries).toEqual([['date', '2024-01-29']]);
  await date.evaluate(element => {
    element.setAttribute('min', '2026-01-01');
    element.setAttribute('max', '2028-12-31');
    element.setAttribute('step', '100000');
    (element as KomaDatePicker).value = '2026-11-20';
    window.datePanelEvents = [];
  });
  await date.locator('.picker-trigger').click();
  await expect(date.getByRole('button', { name: 'Next month', exact: true })).toBeEnabled();
  await date.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(date.getByRole('grid')).toHaveAccessibleName('December 2026');
  await date.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(date.getByRole('grid')).toHaveAccessibleName('January 2027');
  await expect(date.locator('[data-date="2027-01-20"]')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  expect((await state(page)).value).toBe('2026-11-20');
  expect((await state(page)).events).toEqual([]);
});

test('clear really clears required form data, reset is quiet, and today uses the runtime local date', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').click();
  await date.getByRole('button', { name: 'Clear', exact: true }).click();
  expect((await state(page)).entries).toEqual([['date', '']]);
  expect(await date.evaluate(element => (element as KomaDatePicker).validity.valueMissing)).toBe(true);
  expect((await state(page)).events).toEqual([{ id: 'date', type: 'input', value: '' }, { id: 'date', type: 'change', value: '' }]);
  await page.evaluate(() => window.datePanelEvents = []);
  await page.locator('#reset').click();
  await expect(date.locator('input')).toHaveValue('2026-11-20');
  expect((await state(page)).events).toEqual([]);
  const today = await date.evaluate(element => {
    element.removeAttribute('min');
    element.removeAttribute('max');
    (element as KomaDatePicker).value = '';
    const now = new Date();
    return `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  await date.locator('.picker-trigger').click();
  await expect(date.locator(`[data-date="${today}"]`)).toHaveAttribute('aria-current', 'date');
  await expect(date.locator('[aria-selected=true]')).toHaveCount(0);
  await date.getByRole('button', { name: 'Today', exact: true }).click();
  expect((await state(page)).entries).toEqual([['date', today]]);
  await date.locator('.picker-trigger').click();
  await expect(date.locator(`[data-date="${today}"]`)).toHaveAttribute('aria-current', 'date');
  await expect(date.locator('[aria-selected=true]')).toHaveText(String(Number(today.slice(-2))));
});

test('quiet programmatic out-of-range writes stay authoritative and opening only changes viewing context', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').click();
  await date.evaluate(element => (element as KomaDatePicker).value = '2030-01-01');
  await expect(date.locator('#picker-panel')).toBeHidden();
  await expect(date.locator('input')).toHaveValue('2030-01-01');
  expect(await date.evaluate(element => (element as KomaDatePicker).validity.rangeOverflow)).toBe(true);
  await date.locator('.picker-trigger').click();
  await expect(date.getByRole('grid')).toHaveAccessibleName('February 2027');
  await expect(date.locator('[data-date="2027-02-28"]')).toBeFocused();
  await expect(date.getByRole('button', { name: 'Next month', exact: true })).toBeDisabled();
  await date.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await state(page)).entries).toEqual([['date', '2030-01-01']]);
  expect((await state(page)).events).toEqual([]);
  await date.locator('.picker-trigger').click();
  await date.evaluate(element => element.setAttribute('readonly', ''));
  await expect(date.locator('#picker-panel')).toBeHidden();
  await expect(date.locator('.picker-trigger')).toBeDisabled();
  await date.locator('input').focus();
  await date.locator('input').press('Alt+ArrowDown');
  await expect(date.locator('#picker-panel')).toBeHidden();
  await date.evaluate(element => { element.removeAttribute('readonly'); element.setAttribute('disabled', ''); });
  await expect(date.locator('input')).toBeDisabled();
  expect((await state(page)).entries).toEqual([]);
  const disabled = page.locator('#disabled-date');
  await expect(disabled.locator('.picker-trigger')).toBeDisabled();
  await page.locator('#disabled-fields').evaluate(element => (element as HTMLFieldSetElement).disabled = false);
  await disabled.locator('.picker-trigger').click();
  await expect(disabled.locator('#picker-panel')).toBeVisible();
  await page.locator('#disabled-fields').evaluate(element => (element as HTMLFieldSetElement).disabled = true);
  await expect(disabled.locator('#picker-panel')).toBeHidden();
  expect(await page.locator('#disabled-form').evaluate(element => [...new FormData(element as HTMLFormElement)])).toEqual([]);
  expect((await state(page)).events).toEqual([]);
});

test('calendar years below 100 and locale-specific labels never inherit 1900 or a UTC day shift', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.evaluate(element => {
    element.removeAttribute('min');
    element.removeAttribute('max');
    element.setAttribute('lang', 'fr-FR');
    (element as KomaDatePicker).value = '0099-01-01';
  });
  await date.locator('.picker-trigger').click();
  await expect(date.getByRole('grid')).toHaveAccessibleName('janvier 99');
  await expect(date.getByRole('columnheader').first()).toHaveAccessibleName('lundi');
  await expect(date.locator('[data-date="0099-01-01"]')).toBeFocused();
  await expect(date.locator('[data-date="0099-01-01"]')).toHaveAccessibleName('jeudi 1 janvier 99');
  await page.keyboard.press('ArrowLeft');
  await expect(date.getByRole('grid')).toHaveAccessibleName('décembre 98');
  await expect(date.locator('[data-date="0098-12-31"]')).toBeFocused();
  await page.keyboard.press('Space');
  expect((await state(page)).entries).toEqual([['date', '0098-12-31']]);
});

test('Escape closes only the date popup inside a parent dialog, and outside dismissal keeps outside focus', async ({ page }) => {
  await fixture(page);
  await page.locator('#open-dialog').click();
  const parent = page.locator('#parent-dialog');
  const date = page.locator('#dialog-date');
  await date.locator('.picker-trigger').click();
  await expect(date.locator('#picker-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(date.locator('#picker-panel')).toBeHidden();
  await expect(date.locator('.picker-trigger')).toBeFocused();
  expect(await parent.evaluate(element => (element as KomaDialog).open)).toBe(true);
  await date.locator('.picker-trigger').click();
  await page.locator('#dialog-outside').focus();
  await page.locator('#dialog-outside').press('Space');
  // A real outside pointer event, not programmatic state manipulation, light-dismisses.
  await page.locator('#dialog-outside').click({ position: { x: 4, y: 4 } });
  await expect(date.locator('#picker-panel')).toBeHidden();
  await expect(page.locator('#dialog-outside')).toBeFocused();
  expect(await parent.evaluate(element => (element as KomaDialog).open)).toBe(true);
  expect(await page.evaluate(() => window.datePanelEvents)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(parent).not.toHaveAttribute('open', '');
  await page.locator('#date .picker-trigger').click();
  await page.locator('#outside').click();
  await expect(page.locator('#date #picker-panel')).toBeHidden();
  await expect(page.locator('#outside')).toBeFocused();
});

test('390px calendar stays in the viewport and reduced motion leaves real state immediate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').click();
  const bounds = await date.locator('#picker-panel').evaluate(element => {
    const box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, overflow: element.scrollWidth > element.clientWidth + 1 };
  });
  expect(bounds.left).toBeGreaterThanOrEqual(12);
  expect(bounds.right).toBeLessThanOrEqual(378);
  expect(bounds.top).toBeGreaterThanOrEqual(12);
  expect(bounds.bottom).toBeLessThanOrEqual(832);
  expect(bounds.overflow).toBe(false);
  await date.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(date.getByRole('grid')).toHaveAccessibleName('December 2026');
  expect(await date.evaluate(element => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
  await date.locator('[data-date="2026-12-20"]').click();
  expect((await state(page)).entries).toEqual([['date', '2026-12-20']]);
  expect(await date.evaluate(element => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
});

test('full and subtle motion never defer state; off and live policy changes cancel decorative motion', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  await date.locator('.picker-trigger').click();
  expect(await date.evaluate(element => {
    const root = element.shadowRoot!;
    const running = () => root.getAnimations().filter(animation => animation.playState === 'running').length;
    root.querySelector<HTMLButtonElement>('[data-month="1"]')!.click();
    const full = { heading: root.querySelector('#calendar-heading')!.textContent, animated: running() > 0 };
    element.setAttribute('motion', 'subtle');
    root.querySelector<HTMLButtonElement>('[data-month="1"]')!.click();
    const subtle = { heading: root.querySelector('#calendar-heading')!.textContent, animated: running() > 0 };
    element.setAttribute('motion', 'off');
    root.querySelector<HTMLButtonElement>('[data-month="-1"]')!.click();
    return { full, subtle, off: running(), heading: root.querySelector('#calendar-heading')!.textContent, value: (element as KomaDatePicker).value };
  })).toEqual({ full: { heading: 'December 2026', animated: true }, subtle: { heading: 'January 2027', animated: true }, off: 0, heading: 'December 2026', value: '2026-11-20' });
  expect(await date.evaluate(async element => {
    element.removeAttribute('motion');
    element.shadowRoot!.querySelector<HTMLButtonElement>('[data-month="-1"]')!.click();
    element.parentElement!.setAttribute('data-koma-motion', 'off');
    const { promise, resolve } = Promise.withResolvers<void>();
    queueMicrotask(resolve);
    await promise;
    return { running: element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length, value: (element as KomaDatePicker).value };
  })).toEqual({ running: 0, value: '2026-11-20' });
  expect((await state(page)).events).toEqual([]);
});
