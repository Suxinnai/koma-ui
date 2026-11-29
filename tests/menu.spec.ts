import { expect, test, type Page } from '@playwright/test';
import type { KomaMenu } from '../src/components/menu.js';
import type { KomaDropdown } from '../src/components/dropdown.js';

declare global {
  interface Window {
    menuMotion: (level: 'full' | 'subtle' | 'off') => void;
    menuProbe: {
      selections: { source: string; value: string }[];
      toggles: boolean[];
      nativeClicks: number;
      submits: Record<string, FormDataEntryValue>[];
    };
  }
}

async function menuMotionFrames(page: Page): Promise<ComputedKeyframe[]> {
  return page.evaluate(() => [...document.querySelectorAll('koma-menu, koma-dropdown')]
    .flatMap(element => element.shadowRoot!.getAnimations())
    .flatMap(animation => (animation.effect as KeyframeEffect).getKeyframes()));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/menu-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-menu') && customElements.get('koma-dropdown') && window.menuProbe);
});

test('real menu items rove across enabled buttons and links, wrap, and preserve native activation', async ({ page }) => {
  const menu = page.getByRole('menu', { name: 'Inline actions' });
  await expect(menu).toHaveAttribute('aria-orientation', 'vertical');
  await expect(page.locator('#separator')).toHaveAttribute('role', 'separator');
  await expect(page.locator('#separator')).not.toHaveAttribute('tabindex');
  await menu.evaluate(element => (element as KomaMenu).focusFirst());
  await expect(page.locator('#first')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#native-link')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#last')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#first')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#last')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.locator('#first')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('#last')).toBeFocused();
  await expect(menu.locator('[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([
    { source: 'inline', value: 'last' }, { source: 'inline', value: 'last' },
  ]);
  await expect(page.locator('#first')).toHaveAttribute('data-value', 'first');
  await expect(page.locator('#native-link')).toHaveAttribute('href', '#destination');
});

test('native link Enter and added Space activation really navigate and emit once', async ({ page }) => {
  await page.locator('#native-link').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#destination$/);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'inline', value: 'destination' }]);
  await page.evaluate(() => history.replaceState(null, '', location.pathname));
  await page.locator('#native-link').focus();
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/#destination$/);
  expect(await page.evaluate(() => window.menuProbe.selections)).toHaveLength(2);
});

test('disabled items skip navigation and cannot run listeners or navigate', async ({ page }) => {
  await page.locator('#aria-locked').evaluate(element => element.addEventListener('click', () => {
    window.menuProbe.nativeClicks++;
  }));
  await page.locator('#aria-locked').click({ force: true });
  await expect(page).not.toHaveURL(/#blocked$/);
  await page.locator('#aria-locked').focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([]);
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(0);
  await page.locator('#inline').evaluate(element => {
    (element as KomaMenu).disabled = true;
    (element as KomaMenu).focusFirst();
  });
  await expect(page.locator('#inline')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#inline [tabindex="0"]')).toHaveCount(0);
  await page.locator('#native-link').click({ force: true });
  await expect(page).not.toHaveURL(/#destination$/);
});

test('item and cancellable select preventDefault retain native cancellation', async ({ page }) => {
  await page.locator('#native-link').evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }));
  await page.locator('#native-link').click();
  await expect(page).not.toHaveURL(/#destination$/);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([]);
  await page.locator('#inline').evaluate(element => element.addEventListener('select', event => event.preventDefault(), { once: true }));
  await page.locator('#native-link').click();
  await expect(page).not.toHaveURL(/#destination$/);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'inline', value: 'destination' }]);
  await page.locator('#native-link').click();
  await expect(page).toHaveURL(/#destination$/);
});

test('dynamic children retain identity and listeners, and removed items regain original attributes', async ({ page }) => {
  await page.locator('#inline').evaluate(element => {
    const item = document.createElement('button');
    item.id = 'dynamic-item';
    item.type = 'button';
    item.value = 'dynamic';
    item.textContent = '<strong>Real text</strong>';
    item.addEventListener('click', () => window.menuProbe.nativeClicks++);
    element.append(item);
    (element as KomaMenu).focusLast();
  });
  await expect(page.locator('#dynamic-item')).toBeFocused();
  await expect(page.locator('#dynamic-item')).toHaveText('<strong>Real text</strong>');
  await expect(page.locator('#dynamic-item strong')).toHaveCount(0);
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(1);
  await page.locator('#native-link').evaluate(element => document.querySelector('#parking')!.append(element));
  await expect(page.locator('#native-link')).toHaveAttribute('role', 'link');
  await expect(page.locator('#native-link')).toHaveAttribute('tabindex', '-1');
  await page.locator('#dynamic-item').evaluate(element => document.querySelector('#parking')!.append(element));
  await expect(page.locator('#dynamic-item')).not.toHaveAttribute('role');
  await expect(page.locator('#dynamic-item')).not.toHaveAttribute('tabindex');
  await page.locator('#dynamic-item').click();
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(2);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'inline', value: 'dynamic' }]);
});

test('moving a real item between menus preserves its listener and original semantic attributes', async ({ page }) => {
  await page.locator('#first').evaluate(element => document.querySelector('#popup-menu')!.append(element));
  await page.locator('#trigger').click();
  await page.locator('#first').click();
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'popup-menu', value: 'first' }]);
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(1);
  await page.locator('#first').evaluate(element => document.querySelector('#parking')!.append(element));
  await expect(page.locator('#first')).toHaveAttribute('role', 'button');
  await expect(page.locator('#first')).toHaveAttribute('tabindex', '3');
  await page.locator('#first').click();
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(2);
  expect(await page.evaluate(() => window.menuProbe.selections)).toHaveLength(1);
});

test('disconnect restores host and item semantics and reconnect adds no duplicate selection', async ({ page }) => {
  const restored = await page.locator('#inline').evaluate(element => {
    const parent = element.parentElement!;
    element.remove();
    const first = element.querySelector('#first')!;
    const result = {
      role: element.getAttribute('role'), orientation: element.getAttribute('aria-orientation'), label: element.getAttribute('aria-label'),
      firstRole: first.getAttribute('role'), firstTab: first.getAttribute('tabindex'),
      lastRole: element.querySelector('#last')!.getAttribute('role'), separatorRole: element.querySelector('#separator')!.getAttribute('role'),
    };
    parent.append(element);
    return result;
  });
  expect(restored).toEqual({ role: 'group', orientation: 'horizontal', label: null, firstRole: 'button', firstTab: '3', lastRole: null, separatorRole: null });
  await expect(page.locator('#inline')).toHaveAttribute('role', 'menu');
  await page.locator('#first').click();
  expect(await page.evaluate(() => window.menuProbe.nativeClicks)).toBe(1);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'inline', value: 'first' }]);
});

test('menus preserve the native submitter, default button action, and FormData', async ({ page }) => {
  await page.locator('#native-submit').click();
  expect(await page.evaluate(() => window.menuProbe.submits)).toEqual([{ document: 'draft', action: 'save' }]);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'form-menu', value: 'save' }]);
});

test('dropdown opens at keyboard edges and selects exactly once with trigger focus restored', async ({ page }) => {
  const dropdown = page.locator('#dropdown');
  await expect(page.locator('#trigger')).toHaveAttribute('aria-haspopup', 'menu');
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#popup-last')).toBeFocused();
  await expect(dropdown).toHaveAttribute('open');
  await expect(dropdown.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(dropdown).not.toHaveAttribute('open');
  await expect(page.locator('#trigger')).toBeFocused();
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'popup-menu', value: 'copy' }]);
  expect(await page.evaluate(() => window.menuProbe.toggles)).toEqual([true, false]);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#popup-first')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#trigger')).toBeFocused();
});

test('dropdown selection cancellation keeps the popup and link default action cancelled', async ({ page }) => {
  await page.locator('#trigger').click();
  await expect(page.locator('#popup-first')).toBeFocused();
  await page.locator('#dropdown').evaluate(element => element.addEventListener('select', event => event.preventDefault(), { once: true }));
  await page.locator('#popup-link').click();
  await expect(page.locator('#dropdown')).toHaveAttribute('open');
  await expect(page).not.toHaveURL(/#destination$/);
  expect(await page.evaluate(() => window.menuProbe.toggles)).toEqual([true]);
  await page.locator('#popup-link').click();
  await expect(page).toHaveURL(/#destination$/);
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([
    { source: 'popup-menu', value: 'visit' }, { source: 'popup-menu', value: 'visit' },
  ]);
  expect(await page.evaluate(() => window.menuProbe.toggles)).toEqual([true, false]);
});

test('Tab closes the menu popup without trapping keyboard focus', async ({ page }) => {
  await page.locator('#trigger').click();
  await page.keyboard.press('Tab');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await expect(page.locator('#fallback-dropdown').getByRole('button', { name: 'Default trigger' })).toBeFocused();
});

test('Escape cancellation is native and outside dismissal never steals outside focus', async ({ page }) => {
  await page.locator('#trigger').click();
  await page.locator('#popup-menu').evaluate(element => element.addEventListener('keydown', event => {
    if ((event as KeyboardEvent).key === 'Escape') event.preventDefault();
  }, { once: true }));
  await page.keyboard.press('Escape');
  await expect(page.locator('#dropdown')).toHaveAttribute('open');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await expect(page.locator('#trigger')).toBeFocused();
  await page.locator('#trigger').click();
  await page.locator('#outside').click();
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await expect(page.locator('#outside')).toBeFocused();
});

test('disabled and cancelled triggers cannot activate a menu popup', async ({ page }) => {
  await page.locator('#dropdown').evaluate(element => (element as KomaDropdown).disabled = true);
  await page.locator('#trigger').click({ force: true });
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await page.locator('#dropdown').evaluate(element => (element as KomaDropdown).disabled = false);
  await page.locator('#trigger').evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }));
  await page.locator('#trigger').click();
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await page.locator('#trigger').evaluate(element => element.setAttribute('aria-disabled', 'true'));
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  expect(await page.evaluate(() => window.menuProbe.toggles)).toEqual([]);
});

test('disconnecting an open dropdown closes the native surface and can immediately reopen', async ({ page }) => {
  await page.locator('#trigger').click();
  const state = await page.locator('#dropdown').evaluate(element => {
    const parent = element.parentElement!;
    const item = element.querySelector('#popup-first')!;
    element.remove();
    const closed = !element.shadowRoot!.querySelector('.surface')!.matches(':popover-open');
    const restoredRole = item.getAttribute('role');
    parent.append(element);
    return { closed, restoredRole, sameItem: element.querySelector('#popup-first') === item };
  });
  expect(state).toEqual({ closed: true, restoredRole: null, sameItem: true });
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#popup-first')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#popup-last')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  await expect(page.locator('#trigger')).toBeFocused();
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([{ source: 'popup-menu', value: 'copy' }]);
});

test('repeated popup reconnects restore trigger attributes and keep original items and event counts', async ({ page }) => {
  for (let iteration = 0; iteration < 3; iteration++) {
    const triggerState = await page.locator('#dropdown').evaluate(element => {
      const parent = element.parentElement!;
      element.remove();
      const trigger = element.querySelector('#trigger')!;
      const state = [trigger.getAttribute('aria-haspopup'), trigger.getAttribute('aria-expanded')];
      parent.append(element);
      return state;
    });
    expect(triggerState).toEqual(['listbox', 'mixed']);
    await page.locator('#trigger').focus();
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#popup-last')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#trigger')).toBeFocused();
  }
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual(Array.from({ length: 3 }, () => ({ source: 'popup-menu', value: 'copy' })));
  expect(await page.evaluate(() => window.menuProbe.toggles)).toEqual([true, false, true, false, true, false]);
  await page.locator('#fallback-dropdown').getByRole('button', { name: 'Default trigger' }).click();
  await expect(page.locator('#fallback-action')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#fallback-dropdown').getByRole('button', { name: 'Default trigger' })).toBeFocused();
});

test('long menu stays within the viewport and its last real item remains reachable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 300 });
  await page.locator('#popup-menu').evaluate(menu => {
    for (let index = 0; index < 60; index++) {
      const item = document.createElement('button');
      item.type = 'button';
      item.value = String(index);
      item.textContent = `Command ${index}`;
      menu.append(item);
    }
  });
  await page.locator('#trigger').click();
  const surface = page.locator('#dropdown').locator('.surface');
  const bounds = await surface.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(300);
  await page.locator('#popup-menu').evaluate(element => (element as KomaMenu).focusLast());
  const last = page.locator('#popup-menu button').last();
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dropdown')).not.toHaveAttribute('open');
  expect(await page.evaluate(() => window.menuProbe.selections.at(-1))).toEqual({ source: 'popup-menu', value: '59' });
});

test('native dropdown triggers and real commands inherit KOMA sizes and dark material', async ({ page }) => {
  const dropdown = page.locator('#dropdown');
  const trigger = page.locator('#trigger');
  await dropdown.evaluate(element => {
    const host = element as HTMLElement;
    host.style.setProperty('--koma-paper', '#171d19');
    host.style.setProperty('--koma-ink', '#f0f2e9');
    host.style.setProperty('--koma-muted', '#a8b19d');
    host.style.setProperty('--koma-accent', '#d5f36b');
    host.style.setProperty('--koma-accent-ink', '#202820');
  });
  await expect(trigger).toHaveCSS('background-color', 'rgb(23, 29, 25)');
  await expect(trigger).toHaveCSS('color', 'rgb(240, 242, 233)');
  await expect(trigger).toHaveCSS('border-top-style', 'solid');
  expect(await trigger.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe('none');
  for (const [size, font] of [['sm', '12px'], ['md', '14px'], ['lg', '16px']] as const) {
    await dropdown.evaluate((element, value) => element.setAttribute('size', value), size);
    await expect(trigger).toHaveCSS('font-size', font);
    await trigger.click();
    await expect(page.locator('#popup-first')).toHaveCSS('font-size', font);
    await expect(trigger).toHaveCSS('background-color', 'rgb(213, 243, 107)');
    await expect(trigger).toHaveCSS('color', 'rgb(32, 40, 32)');
    await expect(dropdown.locator('.surface')).toHaveCSS('background-color', 'rgb(23, 29, 25)');
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('#popup-menu hr')).not.toHaveAttribute('tabindex');
  await trigger.click();
  await page.locator('#popup-link').focus();
  await page.locator('#popup-link').evaluate(element => element.setAttribute('aria-disabled', 'true'));
  await expect(page.locator('#popup-link')).toHaveCSS('color', 'rgb(168, 177, 157)');
  await expect(page.locator('#popup-link')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await trigger.evaluate(element => element.setAttribute('aria-disabled', 'true'));
  await expect(trigger).toHaveCSS('background-color', 'rgb(23, 29, 25)');
  await expect(trigger).toHaveCSS('color', 'rgb(168, 177, 157)');
});

test('an existing koma-button trigger keeps its own single authored frame', async ({ page }) => {
  await page.locator('#trigger').evaluate(element => {
    const trigger = document.createElement('koma-button');
    trigger.id = 'authored-trigger';
    trigger.slot = 'trigger';
    trigger.textContent = 'Authored action';
    trigger.setAttribute('variant', 'secondary');
    element.replaceWith(trigger);
  });
  const trigger = page.locator('#authored-trigger');
  await expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
  await expect(trigger).toHaveCSS('border-top-width', '0px');
  await expect(trigger).toHaveCSS('box-shadow', 'none');
  expect(await trigger.getByRole('button').evaluate(element => getComputedStyle(element).boxShadow)).not.toBe('none');
  await trigger.getByRole('button').click();
  await expect(page.locator('#popup-first')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger.getByRole('button')).toBeFocused();
});

test('command guide moves instead of scaling native items and cancels on local and inherited policy changes', async ({ page }) => {
  const dropdown = page.locator('#dropdown');
  const menu = page.locator('#popup-menu');
  await dropdown.evaluate(element => {
    element.setAttribute('motion', 'full');
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
  });
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowDown');
  await expect(menu.locator('.guide')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#popup-link')).toBeFocused();
  expect(await menu.locator('.guide').evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
  expect(await menu.evaluate(element => [...element.querySelectorAll('button, a')].flatMap(item => item.getAnimations()).length)).toBe(0);
  await menu.evaluate(element => element.setAttribute('motion', 'off'));
  expect(await menu.evaluate(element => [...element.shadowRoot!.querySelectorAll('*')].flatMap(item => item.getAnimations()).length)).toBe(0);
  const landing = await menu.evaluate(element => {
    const guide = element.shadowRoot!.querySelector('.guide')!.getBoundingClientRect();
    const item = element.querySelector('#popup-link')!.getBoundingClientRect();
    return { difference: Math.abs(guide.top - item.top), height: Math.abs(guide.height - item.height) };
  });
  expect(landing.difference).toBeLessThan(1);
  expect(landing.height).toBeLessThan(1);
  await menu.evaluate(element => (element as KomaMenu).disabled = true);
  await expect(menu.locator('.guide')).toBeHidden();
  await expect(menu.locator('[tabindex="0"]')).toHaveCount(0);
  await menu.evaluate(element => {
    (element as KomaMenu).disabled = false;
    element.setAttribute('motion', 'full');
  });
  await page.keyboard.press('ArrowDown');
  expect(await menu.locator('.guide').evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
  await dropdown.evaluate(element => element.setAttribute('motion', 'off'));
  await expect.poll(() => menu.evaluate(element => [...element.shadowRoot!.querySelectorAll('*')].flatMap(item => item.getAnimations()).length)).toBe(0);
  await expect(menu.locator('.guide')).toBeVisible();
  await dropdown.evaluate(element => element.setAttribute('motion', 'full'));
  await page.keyboard.press('ArrowUp');
  await page.evaluate(() => window.menuMotion('off'));
  expect(await menuMotionFrames(page)).toEqual([]);
  await expect(dropdown).toHaveAttribute('open');
  await expect(page.locator('#popup-link')).toBeFocused();
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(menu.locator('.guide')).toBeHidden();
});

test('system reduction cancels unfolding and reconnects stay still while subtle motion remains opacity-only', async ({ page }) => {
  const dropdown = page.locator('#dropdown');
  await dropdown.evaluate(element => {
    element.setAttribute('motion', 'full');
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
  });
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowDown');
  expect(await dropdown.locator('.surface').evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => menuMotionFrames(page)).toEqual([]);
  await dropdown.evaluate(element => {
    const parent = element.parentElement!;
    element.remove();
    parent.append(element);
  });
  await page.locator('#trigger').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#popup-first')).toBeFocused();
  expect(await menuMotionFrames(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#trigger')).toBeFocused();
  const restoredPreference = page.evaluate(() => new Promise<void>(resolve => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    if (!media.matches) resolve();
    else media.addEventListener('change', () => resolve(), { once: true });
  }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await restoredPreference;
  await page.evaluate(() => window.menuMotion('subtle'));
  await page.keyboard.press('ArrowDown');
  const frames = await menuMotionFrames(page);
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.some(frame => 'transform' in frame || 'clipPath' in frame)).toBe(false);
  await page.keyboard.press('Escape');
  expect(await menuMotionFrames(page)).toEqual([]);
});

test('native fieldset disabling clears command decoration without submitting or replacing the real button', async ({ page }) => {
  await page.locator('#form-menu').evaluate(element => {
    const fieldset = document.createElement('fieldset');
    fieldset.id = 'menu-fieldset';
    element.before(fieldset);
    fieldset.append(element);
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
  });
  await page.locator('#native-submit').focus();
  await page.keyboard.down('Space');
  await expect(page.locator('#form-menu').locator('.guide')).toBeVisible();
  await page.locator('#menu-fieldset').evaluate(element => (element as HTMLFieldSetElement).disabled = true);
  await expect(page.locator('#form-menu').locator('.guide')).toBeHidden();
  await expect(page.locator('#form-menu [tabindex="0"]')).toHaveCount(0);
  expect(await page.locator('#form-menu').evaluate(element => [...element.shadowRoot!.querySelectorAll('*')].flatMap(item => item.getAnimations()).length)).toBe(0);
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => window.menuProbe.submits)).toEqual([]);
  expect(await page.evaluate(() => window.menuProbe.selections)).toEqual([]);
  await page.locator('#menu-fieldset').evaluate(element => (element as HTMLFieldSetElement).disabled = false);
  await page.locator('#native-submit').click();
  expect(await page.evaluate(() => window.menuProbe.submits)).toEqual([{ document: 'draft', action: 'save' }]);
});
