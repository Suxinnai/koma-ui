import { expect, test, type Page } from '@playwright/test';
import type { KomaForm } from '../src/components/form.js';
import type { KomaInput } from '../src/components/input.js';

declare global {
  interface Window {
    formStructure: { submits: number; resets: number; inputs: number; changes: number; cancelReset: boolean };
  }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/form-structure-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-form') && customElements.get('koma-form-item') && customElements.get('koma-label'));
}



test('form items author only their associated native text field surfaces', async ({ page }) => {
  await fixture(page);
  const email = await page.locator('#email').evaluate(element => {
    const style = getComputedStyle(element);
    return { borderStyle: style.borderTopStyle, borderWidth: style.borderTopWidth, background: style.backgroundColor, padding: style.padding, marked: element.hasAttribute('data-koma-item-control') };
  });
  expect(email.borderStyle).toBe('solid');
  expect(Number.parseFloat(email.borderWidth)).toBeGreaterThan(0);
  expect(email.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(email.padding).not.toBe('0px');
  expect(email.marked).toBe(true);
  await expect(page.locator('#consent')).not.toHaveAttribute('data-koma-item-control');
  await expect(page.locator('#email-item > [slot="koma-item-label"]')).toContainText('Email address');
  await expect(page.locator('#email-item > [slot="koma-item-description"]')).toContainText('Use your working address.');
});
test('the light DOM form owns native and KOMA controls, with silent live writes and one cancelled native submit', async ({ page }) => {
  await fixture(page);
  expect(await page.locator('#enhancer').evaluate(element => {
    const form = (element as KomaForm).nativeForm!;
    const native = document.querySelector<HTMLInputElement>('#email')!;
    const custom = document.querySelector<KomaInput>('#title')!;
    return { direct: form.parentElement === element, nativeOwner: native.form === form, customOwner: custom.form === form, shadowForm: !!element.shadowRoot!.querySelector('form') };
  })).toEqual({ direct: true, nativeOwner: true, customOwner: true, shadowForm: false });
  await page.locator('#email').evaluate(element => (element as HTMLInputElement).value = 'author@example.com');
  await page.locator('#title').evaluate(element => (element as KomaInput).value = 'Live title');
  expect(await page.evaluate(() => [window.formStructure.inputs, window.formStructure.changes])).toEqual([0, 0]);
  expect(await page.locator('#enhancer').evaluate(element => Object.fromEntries(new FormData((element as KomaForm).nativeForm!)))).toEqual({ email: 'author@example.com', title: 'Live title', reset: 'named reset', requestSubmit: 'named submit', checkValidity: 'named validity', elements: 'named elements' });
  await page.locator('#enhancer').evaluate(element => (element as KomaForm).requestSubmit(document.querySelector<HTMLElement>('#submit-native')!));
  expect(await page.evaluate(() => window.formStructure.submits)).toBe(1);
  await expect(page.locator('#submitted')).toContainText('"action":"save"');
  await expect(page.locator('#title').getByRole('textbox')).toHaveValue('Live title');
});

test('required validation has one native invalid event, a usable summary, and clears on correction', async ({ page }) => {
  await fixture(page);
  await page.locator('#email').evaluate(element => {
    element.addEventListener('invalid', () => element.setAttribute('data-invalid-count', String(Number(element.getAttribute('data-invalid-count') || 0) + 1)));
  });
  expect(await page.locator('#enhancer').evaluate(element => (element as KomaForm).checkValidity())).toBe(false);
  await expect(page.locator('#email')).toHaveAttribute('data-invalid-count', '1');
  const summary = page.getByRole('region', { name: 'Review these fields' });
  await expect(summary).toBeVisible();
  await summary.getByRole('button').click();
  await expect(page.locator('#email')).toBeFocused();
  await page.locator('#email').fill('valid@example.com');
  await expect(summary).toBeHidden();
  expect(await page.locator('#enhancer').evaluate(element => (element as KomaForm).reportValidity())).toBe(true);
  await expect(page.locator('#email')).toHaveAttribute('data-invalid-count', '1');
  await page.locator('#email').fill('');
  await page.locator('#submit-native').click();
  await expect(page.locator('#email')).toBeFocused();
  await expect(summary).toBeVisible();
  expect(await page.evaluate(() => window.formStructure.submits)).toBe(0);
});

test('reset cancellation preserves state and errors; accepted reset restores native defaults', async ({ page }) => {
  await fixture(page);
  await page.locator('#title').getByRole('textbox').fill('Changed');
  await page.locator('#enhancer').evaluate(element => (element as KomaForm).checkValidity());
  await page.evaluate(() => window.formStructure.cancelReset = true);
  await page.locator('#enhancer').evaluate(element => (element as KomaForm).reset());
  await expect(page.locator('#title').getByRole('textbox')).toHaveValue('Changed');
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeVisible();
  await page.evaluate(() => window.formStructure.cancelReset = false);
  await page.locator('#reset-native').click();
  await expect(page.locator('#title').getByRole('textbox')).toHaveValue('Original');
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeHidden();
  expect(await page.evaluate(() => window.formStructure.resets)).toBe(2);
});

test('real names and descriptions preserve consumer labels, activate fields, and restore KOMA metadata', async ({ page }) => {
  await fixture(page);
  await expect(page.locator('#email')).toHaveAccessibleName(/Email address/);
  await expect(page.locator('#email')).toHaveAccessibleDescription('We never publish this. Use your working address.');
  await expect(page.locator('#title').getByRole('textbox')).toHaveAccessibleName('Project title');
  await expect(page.locator('#title').getByRole('textbox')).toHaveAccessibleDescription('Keep it short.');
  await expect(page.locator('#protected-field')).toHaveAccessibleName('Consumer label');
  await expect(page.locator('#protected-field')).toHaveAccessibleDescription('Consumer description Extra description');
  await expect(page.locator('#consent')).toHaveAccessibleName('Accept terms');
  await page.locator('#consent-label').click();
  await expect(page.locator('#consent')).toBeFocused();
  await expect(page.locator('#consent')).toBeChecked();
  await page.locator('#title-item').evaluate(element => element.removeAttribute('for'));
  await expect(page.locator('#title').getByRole('textbox')).toHaveAccessibleName('Original caption');
  await expect(page.locator('#title').getByRole('textbox')).toHaveAccessibleDescription('Original help');
  await page.locator('#protected-item').evaluate(element => element.removeAttribute('for'));
  await expect(page.locator('#protected-field')).toHaveAttribute('aria-describedby', 'protected-hint');
});

test('local dynamic targets, retargeting, disconnection and reconnection keep associations real', async ({ page }) => {
  await fixture(page);
  await page.locator('#dynamic-item').evaluate(element => {
    const input = document.createElement('input');
    input.id = 'dynamic-field';
    element.append(input);
  });
  await expect(page.locator('#dynamic-field')).toHaveAccessibleName('Dynamic field');
  await expect(page.locator('#dynamic-field')).toHaveAccessibleDescription('Dynamic help');
  await page.locator('#dynamic-item').evaluate(element => {
    const second = document.createElement('input');
    second.id = 'second-field';
    second.setAttribute('aria-label', 'Consumer second field');
    element.append(second);
    element.setAttribute('for', 'second-field');
  });
  await expect(page.locator('#dynamic-field')).not.toHaveAttribute('aria-describedby');
  await expect(page.locator('#second-field')).toHaveAccessibleName('Consumer second field');
  await expect(page.locator('#second-field')).toHaveAccessibleDescription('Dynamic help');
  await page.locator('#dynamic-item').evaluate(element => {
    const parent = element.parentElement!;
    element.remove();
    const field = element.querySelector('#second-field')!;
    if (field.hasAttribute('aria-describedby')) throw new Error('Disconnected item retained its generated description');
    parent.append(element);
  });
  await expect(page.locator('#second-field')).toHaveAccessibleName('Consumer second field');
  await expect(page.locator('#second-field')).toHaveAccessibleDescription('Dynamic help');
  await page.locator('#enhancer').evaluate(element => {
    const parent = element.parentElement!;
    element.remove();
    parent.append(element);
  });
  await page.locator('#submit-native').click();
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeVisible();
  await page.locator('#email').fill('reconnected@example.com');
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeHidden();
});

test('silent corrections are reflected by delegated validation without another invalid event', async ({ page }) => {
  await fixture(page);
  expect(await page.locator('#enhancer').evaluate(element => (element as KomaForm).checkValidity())).toBe(false);
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeVisible();
  await page.locator('#email').evaluate(element => (element as HTMLInputElement).value = 'silent@example.com');
  expect(await page.locator('#enhancer').evaluate(element => (element as KomaForm).checkValidity())).toBe(true);
  await expect(page.getByRole('region', { name: 'Review these fields' })).toBeHidden();
  expect(await page.evaluate(() => [window.formStructure.inputs, window.formStructure.changes])).toEqual([0, 0]);
});

test('standalone labels retarget locally and preserve inherited consumer references on disconnect', async ({ page }) => {
  await fixture(page);
  await page.locator('#consent-scope').evaluate(element => {
    const input = document.createElement('input');
    input.id = 'replacement-consent';
    input.type = 'checkbox';
    element.append(input);
    element.querySelector('koma-label')!.setAttribute('for', input.id);
  });
  await expect(page.locator('#consent')).not.toHaveAttribute('aria-labelledby');
  await expect(page.locator('#replacement-consent')).toHaveAccessibleName('Accept terms');
  await page.locator('#consent-label').click();
  await expect(page.locator('#replacement-consent')).toBeChecked();
  await page.locator('#consent-scope').evaluate(element => {
    const label = element.querySelector('koma-label')!;
    label.remove();
    const input = element.querySelector('#replacement-consent')!;
    if (input.hasAttribute('aria-labelledby')) throw new Error('Disconnected label retained its owned reference');
    input.setAttribute('aria-labelledby', label.id);
    element.append(label);
    label.remove();
    if (input.getAttribute('aria-labelledby') !== label.id) throw new Error('Disconnected label removed a consumer-owned reference');
    element.append(label);
  });
  await expect(page.locator('#replacement-consent')).toHaveAccessibleName('Accept terms');
});
