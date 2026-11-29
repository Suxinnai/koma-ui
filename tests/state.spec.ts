import { expect, test, type Page, type Route } from '@playwright/test';
import type { KomaTag } from '../src/components/tag.js';
import type { KomaImage } from '../src/components/image.js';

interface StateEvent { id: string; type: string; detail?: unknown }
declare global {
  interface Window {
    stateEvents: StateEvent[];
    stateMotion: (value: 'full' | 'subtle' | 'off') => void;
  }
}

const asset = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="24"><path fill="#d5f36b" d="M0 0h40v24H0z"/><path stroke="#202820" d="m0 24 15-15 25 15"/></svg>';

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/state-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-tag') && customElements.get('koma-image') && customElements.get('koma-loading') && customElements.get('koma-empty') && typeof window.stateMotion === 'function');
}

async function imageFixture(page: Page): Promise<void> {
  await fixture(page);
  // Keep the registered library, but isolate content-image requests and their real DOM events.
  await page.setContent('<button id="outside" type="button">Unrelated action</button><koma-image id="image" alt="A long description of the original lime landscape, ink outline, and paper background" width="320" height="192" fit="contain"><span id="image-fallback" slot="fallback">No landscape available</span></koma-image>');
  await page.evaluate(() => {
    window.stateEvents = [];
    const image = document.querySelector('#image')!;
    for (const type of ['load', 'error']) image.addEventListener(type, event => window.stateEvents.push({ id: image.id, type, detail: (event as CustomEvent).detail }));
  });
}

async function settleFrames(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
  });
}

async function motionCount(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate(element => Array.from(element.shadowRoot!.querySelectorAll('*'))
    .reduce((count, node) => count + node.getAnimations().length, 0));
}

test('display and feedback expose truthful accessible names without duplicate image identity', async ({ page }) => {
  await fixture(page);
  await expect(page.locator('#tag').getByRole('button', { name: 'Remove Design systems' })).toBeEnabled();
  await expect(page.locator('#disabled-tag').getByRole('button', { name: 'Remove Fixed category' })).toBeDisabled();
  await expect(page.locator('#plain-tag').getByRole('button')).toHaveCount(0);
  await expect(page.locator('#image').getByRole('img', { name: 'An original lime landscape on paper' })).toHaveCount(1);
  await expect(page.locator('#loading').getByRole('status')).toHaveAccessibleName('Reading local projects');
  await expect(page.locator('#inline-loading').getByRole('status')).toHaveAccessibleName('Waiting for local data');
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.locator('#empty').getByRole('heading', { name: 'No local drafts', level: 2 })).toBeVisible();
  await expect(page.locator('#empty').getByRole('region')).toHaveAccessibleDescription('Create a local draft to put something here.');
  await expect(page.locator('#default-empty').getByRole('heading', { name: 'No items yet' })).toBeVisible();
  await expect(page.locator('#default-empty').getByRole('button')).toHaveCount(0);
  await expect(page.locator('#empty').getByRole('img')).toHaveCount(0);
});

test('a tag close is one cancelable event with immediate hiding and no focus management', async ({ page }) => {
  await fixture(page);
  const tag = page.locator('#tag');
  const close = tag.getByRole('button', { name: 'Remove Design systems' });
  await tag.evaluate(element => element.addEventListener('close', event => event.preventDefault(), { once: true }));
  await close.click();
  await expect(tag).toBeVisible();
  expect(await page.evaluate(() => window.stateEvents.filter(event => event.type === 'close'))).toHaveLength(1);
  await close.click();
  await expect(tag).toBeHidden();
  expect(await page.evaluate(() => window.stateEvents.filter(event => event.type === 'close'))).toHaveLength(2);
  await tag.evaluate(element => (element as KomaTag).show());
  await page.locator('#outside').focus();
  expect(await tag.evaluate(element => {
    const accepted = (element as KomaTag).close();
    return { accepted, hiddenImmediately: (element as HTMLElement).hidden, stillConnected: element.isConnected };
  })).toEqual({ accepted: true, hiddenImmediately: true, stillConnected: true });
  await expect(page.locator('#outside')).toBeFocused();
  expect(await tag.evaluate(element => (element as KomaTag).close())).toBe(false);
  expect(await page.evaluate(() => window.stateEvents.filter(event => event.type === 'close'))).toHaveLength(3);
});

test('tag content, listeners, disabled behavior and reconnects preserve consumer DOM', async ({ page }) => {
  await fixture(page);
  const content = await page.locator('#tag-content').elementHandle();
  const tag = page.locator('#tag');
  await tag.evaluate(element => {
    const tag = element as KomaTag;
    tag.close();
    tag.setAttribute('size', 'lg');
    tag.setAttribute('variant', 'outline');
    tag.show();
    const parent = tag.parentElement!;
    tag.remove();
    parent.append(tag);
  });
  expect(await tag.evaluate((element, original) => element.querySelector('#tag-content') === original, content)).toBe(true);
  await page.locator('#tag-content').click();
  await expect(page.locator('#preserved-clicks')).toHaveText('1');
  await page.locator('#tag-content').evaluate(element => element.textContent = 'Updated category');
  await expect(tag.getByRole('button', { name: 'Remove Updated category' })).toBeVisible();
  await tag.getByRole('button').click();
  expect(await page.evaluate(() => window.stateEvents.filter(event => event.id === 'tag' && event.type === 'close'))).toHaveLength(2);
  const disabled = page.locator('#disabled-tag');
  expect(await disabled.evaluate(element => {
    element.shadowRoot!.querySelector('button')!.click();
    return (element as KomaTag).close();
  })).toBe(false);
  await expect(disabled).toBeVisible();
  expect(await page.evaluate(() => window.stateEvents.filter(event => event.id === 'disabled-tag'))).toEqual([]);
  await content?.dispose();
});

test('tag press feedback stays local, settles quietly, and stops when disabled or motion is off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await fixture(page);
  const tag = page.locator('#tag');
  const close = tag.getByRole('button');
  await close.focus();
  await page.keyboard.down(' ');
  await expect.poll(() => motionCount(page, '#tag')).toBeGreaterThan(0);
  await tag.evaluate(element => (element as KomaTag).disabled = true);
  await expect.poll(() => motionCount(page, '#tag')).toBe(0);
  await page.keyboard.up(' ');
  await expect(tag).toBeVisible();
  await tag.evaluate(element => {
    (element as KomaTag).disabled = false;
    element.setAttribute('motion', 'off');
    element.addEventListener('close', event => event.preventDefault(), { once: true });
  });
  await close.focus();
  await page.keyboard.down(' ');
  expect(await motionCount(page, '#tag')).toBe(0);
  await page.keyboard.up(' ');
  await expect(tag).toBeVisible();
  await tag.evaluate(element => {
    element.removeAttribute('motion');
    (element as KomaTag).show();
  });
  expect(await motionCount(page, '#tag')).toBe(0);
});

test('content images load, fail, and recover using only routed local assets without layout shift', async ({ page }) => {
  const requested: string[] = [];
  await page.route('**/state-assets/**', route => {
    const path = new URL(route.request().url()).pathname;
    requested.push(path);
    return path.endsWith('missing.svg')
      ? route.fulfill({ status: 404, contentType: 'text/plain', body: 'No image' })
      : route.fulfill({ contentType: 'image/svg+xml', body: asset });
  });
  await imageFixture(page);
  const image = page.locator('#image');
  const name = 'A long description of the original lime landscape, ink outline, and paper background';
  const originalFallback = await page.locator('#image-fallback').elementHandle();
  const originalBox = await image.boundingBox();
  await page.locator('#outside').focus();
  await expect(image).toHaveAttribute('data-state', 'empty');
  expect(requested).toEqual([]);
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/good.svg');
  await expect(image).toHaveAttribute('data-state', 'loaded');
  await expect(image.locator('img')).toBeVisible();
  await expect(image.locator('img')).toHaveAttribute('alt', name);
  await expect(image.locator('img')).toHaveAttribute('width', '320');
  await expect(image.locator('img')).toHaveAttribute('height', '192');
  await expect(image.locator('img')).toHaveAttribute('loading', 'eager');
  await expect(image.locator('img')).toHaveCSS('object-fit', 'contain');
  await expect(image.getByRole('img', { name, exact: true })).toHaveCount(1);
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/missing.svg');
  await expect(image).toHaveAttribute('data-state', 'error');
  await expect(image.locator('img')).toBeHidden();
  await expect(page.locator('#image-fallback')).toBeVisible();
  await expect(image.getByRole('img', { name, exact: true })).toHaveCount(1);
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/recovered.svg');
  await expect(image).toHaveAttribute('data-state', 'loaded');
  expect(await image.boundingBox()).toEqual(originalBox);
  expect(await image.evaluate((element, original) => element.querySelector('#image-fallback') === original, originalFallback)).toBe(true);
  expect(await page.evaluate(() => window.stateEvents)).toEqual([
    { id: 'image', type: 'load', detail: { src: '/state-assets/good.svg', naturalWidth: 40, naturalHeight: 24 } },
    { id: 'image', type: 'error', detail: { src: '/state-assets/missing.svg' } },
    { id: 'image', type: 'load', detail: { src: '/state-assets/recovered.svg', naturalWidth: 40, naturalHeight: 24 } },
  ]);
  expect(requested).toEqual(['/state-assets/good.svg', '/state-assets/missing.svg', '/state-assets/recovered.svg']);
  await expect(page.locator('#outside')).toBeFocused();
  await image.evaluate(element => (element as KomaImage).alt = '');
  await expect(image.getByRole('img')).toHaveCount(0);
  await originalFallback?.dispose();
});

test('an actual successful image load reveals once and quiet writes or policy changes settle it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/state-assets/reveal-*.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: asset }));
  await imageFixture(page);
  const image = page.locator('#image');
  expect(await motionCount(page, '#image')).toBe(0);
  const loaded = await image.evaluate(async element => {
    const ready = Promise.withResolvers<{ motions: number; fallbackHidden: boolean; visibleImage: boolean }>();
    element.addEventListener('load', () => {
      const root = element.shadowRoot!;
      ready.resolve({
        motions: Array.from(root.querySelectorAll('*')).reduce((count, node) => count + node.getAnimations().length, 0),
        fallbackHidden: (root.querySelector('[part="fallback"]') as HTMLElement).hidden,
        visibleImage: !(root.querySelector('img') as HTMLImageElement).hidden,
      });
    }, { once: true });
    (element as KomaImage).src = '/state-assets/reveal-full.svg';
    return ready.promise;
  });
  expect(loaded.motions).toBeGreaterThan(0);
  expect(loaded.fallbackHidden).toBe(true);
  expect(loaded.visibleImage).toBe(true);
  await image.evaluate(element => (element as KomaImage).alt = 'An updated landscape description');
  expect(await motionCount(page, '#image')).toBe(0);
  await page.evaluate(() => { window.stateMotion('off'); window.stateMotion('full'); });
  expect(await motionCount(page, '#image')).toBe(0);
  await image.evaluate(element => element.setAttribute('motion', 'off'));
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/reveal-still.svg');
  await expect(image).toHaveAttribute('data-state', 'loaded');
  expect(await motionCount(page, '#image')).toBe(0);
  await expect(image.locator('img')).toBeVisible();
  await expect(image.getByRole('img', { name: 'An updated landscape description' })).toHaveCount(1);
});

test('stale sources and loads after disconnect cannot overwrite current image state or emit late events', async ({ page }) => {
  const slow = Promise.withResolvers<Route>();
  const detachedLoad = Promise.withResolvers<Route>();
  await page.route('**/state-assets/slow.svg', route => slow.resolve(route));
  await page.route('**/state-assets/detached.svg', route => detachedLoad.resolve(route));
  await page.route('**/state-assets/current.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: asset }));
  await imageFixture(page);
  const image = page.locator('#image');
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/slow.svg');
  const oldRequest = await slow.promise;
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/current.svg');
  await expect(image).toHaveAttribute('data-state', 'loaded');
  // Removing the old internal img may cancel its request; either response outcome is valid.
  await oldRequest.fulfill({ contentType: 'image/svg+xml', body: asset }).catch(() => undefined);
  await settleFrames(page);
  expect(await page.evaluate(() => window.stateEvents)).toEqual([{ id: 'image', type: 'load', detail: { src: '/state-assets/current.svg', naturalWidth: 40, naturalHeight: 24 } }]);
  await image.evaluate(element => (element as KomaImage).src = '/state-assets/detached.svg');
  const pending = await detachedLoad.promise;
  expect(await motionCount(page, '#image')).toBe(0);
  const detached = await image.elementHandle();
  await detached!.evaluate(element => element.remove());
  expect(await detached!.evaluate(element => Array.from(element.shadowRoot!.querySelectorAll('*')).reduce((count, node) => count + node.getAnimations().length, 0))).toBe(0);
  await pending.fulfill({ contentType: 'image/svg+xml', body: asset });
  await expect.poll(() => detached!.evaluate(element => element.shadowRoot!.querySelector('img')!.complete)).toBe(true);
  expect(await page.evaluate(() => window.stateEvents)).toHaveLength(1);
  await page.evaluate(element => document.body.append(element!), detached);
  await expect(image).toHaveAttribute('data-state', 'loaded');
  expect(await page.evaluate(() => window.stateEvents)).toHaveLength(2);
  await settleFrames(page);
  expect(await page.evaluate(() => window.stateEvents)).toHaveLength(2);
  await image.evaluate(element => (element as KomaImage).src = '');
  await expect(image).toHaveAttribute('data-state', 'empty');
  await expect(image.locator('img')).not.toHaveAttribute('src');
  expect(await page.evaluate(() => window.stateEvents)).toHaveLength(2);
  await detached?.dispose();
});

test('loading respects subtle, off, reduced motion, ancestor policy, hidden state and disconnect', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await fixture(page);
  const loading = page.locator('#loading');
  const active = () => motionCount(page, '#loading');
  const opacityOnly = () => loading.evaluate(element => Array.from(element.shadowRoot!.querySelectorAll('*'))
    .flatMap(node => node.getAnimations())
    .every(animation => (animation.effect as KeyframeEffect).getKeyframes()
      .every(frame => Object.keys(frame).every(key => ['offset', 'computedOffset', 'easing', 'composite', 'opacity'].includes(key)))));
  await expect.poll(active).toBeGreaterThan(0);
  expect(await opacityOnly()).toBe(false);
  await page.locator('#outside').focus();
  await page.evaluate(() => window.stateMotion('subtle'));
  await expect.poll(active).toBeGreaterThan(0);
  await expect.poll(opacityOnly).toBe(true);
  await page.evaluate(() => window.stateMotion('off'));
  await expect.poll(active).toBe(0);
  await page.evaluate(() => window.stateMotion('full'));
  await expect.poll(active).toBeGreaterThan(0);
  await loading.evaluate(element => element.setAttribute('motion', 'off'));
  await expect.poll(active).toBe(0);
  await loading.evaluate(element => element.removeAttribute('motion'));
  await expect.poll(active).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(active).toBe(0);
  await expect(loading.getByRole('status', { name: 'Reading local projects' })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(active).toBeGreaterThan(0);
  await page.locator('#motion-scope').evaluate(element => element.setAttribute('data-koma-motion', 'off'));
  await expect.poll(active).toBe(0);
  await page.locator('#motion-scope').evaluate(element => element.removeAttribute('data-koma-motion'));
  await expect.poll(active).toBeGreaterThan(0);
  await page.locator('#motion-scope').evaluate(element => element.setAttribute('data-koma-motion', 'subtle'));
  await expect.poll(active).toBeGreaterThan(0);
  await expect.poll(opacityOnly).toBe(true);
  await page.locator('#motion-scope').evaluate(element => element.removeAttribute('data-koma-motion'));
  await expect.poll(opacityOnly).toBe(false);
  await page.locator('#motion-scope').evaluate(element => (element as HTMLElement).hidden = true);
  await expect.poll(active).toBe(0);
  await page.locator('#motion-scope').evaluate(element => (element as HTMLElement).hidden = false);
  await expect.poll(active).toBeGreaterThan(0);
  await loading.evaluate(element => (element as HTMLElement).hidden = true);
  await expect.poll(active).toBe(0);
  await loading.evaluate(element => (element as HTMLElement).hidden = false);
  await expect.poll(active).toBeGreaterThan(0);
  await loading.evaluate(element => (element as HTMLElement).style.setProperty('--koma-motion-rate', '.5'));
  await expect.poll(() => loading.evaluate(element => Array.from(element.shadowRoot!.querySelectorAll('*'))
    .flatMap(node => node.getAnimations()).every(animation => animation.playbackRate === .5))).toBe(true);
  await page.locator('#motion-scope').evaluate(element => (element as HTMLElement).style.display = 'none');
  await expect.poll(active).toBe(0);
  await page.locator('#motion-scope').evaluate(element => (element as HTMLElement).style.removeProperty('display'));
  await expect.poll(active).toBeGreaterThan(0);
  const detached = await loading.elementHandle();
  await detached!.evaluate(element => element.remove());
  expect(await detached!.evaluate(element => Array.from(element.shadowRoot!.querySelectorAll('*')).reduce((count, node) => count + node.getAnimations().length, 0))).toBe(0);
  await page.evaluate(element => document.querySelector('#motion-scope')!.append(element!), detached);
  await expect.poll(active).toBeGreaterThan(0);
  await expect(page.locator('#outside')).toBeFocused();
  expect(await loading.getAttribute('aria-valuenow')).toBeNull();
  expect(await page.evaluate(() => window.stateEvents)).toEqual([]);
  await detached?.dispose();
});

test('empty preserves native actions and listeners across text updates and never steals focus', async ({ page }) => {
  await fixture(page);
  const empty = page.locator('#empty');
  const action = await page.locator('#empty-action').elementHandle();
  await page.locator('#outside').focus();
  await empty.evaluate(element => {
    element.setAttribute('heading', 'No matching local drafts');
    element.setAttribute('description', '');
    element.setAttribute('size', 'sm');
    const parent = element.parentElement!;
    element.remove();
    parent.append(element);
  });
  await expect(page.locator('#outside')).toBeFocused();
  await expect(empty.getByRole('heading', { name: 'No matching local drafts', level: 2 })).toBeVisible();
  await expect(empty.getByRole('region')).not.toHaveAttribute('aria-describedby');
  expect(await empty.evaluate((element, original) => element.querySelector('#empty-action') === original, action)).toBe(true);
  await empty.getByRole('button', { name: 'Create local draft' }).click();
  await expect(page.getByRole('list', { name: 'Local drafts' })).toHaveText('Untitled local draft');
  await expect(empty).toBeHidden();
  expect(await page.evaluate(() => window.stateEvents)).toEqual([]);
  await action?.dispose();
});

test('empty appearance cues follow visibility rather than query text and respect quiet motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await fixture(page);
  const empty = page.locator('#empty');
  await empty.scrollIntoViewIfNeeded();
  await empty.evaluate(element => (element as HTMLElement).hidden = true);
  expect(await motionCount(page, '#empty')).toBe(0);
  await empty.evaluate(element => (element as HTMLElement).hidden = false);
  await expect.poll(() => motionCount(page, '#empty')).toBeGreaterThan(0);
  await empty.evaluate(element => {
    element.setAttribute('heading', 'No matching drafts');
    element.setAttribute('description', 'Try another local search.');
  });
  expect(await motionCount(page, '#empty')).toBe(0);
  await empty.evaluate(element => element.setAttribute('heading', 'No matching published drafts'));
  expect(await motionCount(page, '#empty')).toBe(0);
  await empty.evaluate(element => (element as HTMLElement).hidden = true);
  await empty.evaluate(element => (element as HTMLElement).hidden = false);
  await expect.poll(() => motionCount(page, '#empty')).toBeGreaterThan(0);
  await empty.evaluate(element => element.setAttribute('motion', 'off'));
  expect(await motionCount(page, '#empty')).toBe(0);
  await empty.evaluate(element => (element as HTMLElement).hidden = true);
  await empty.evaluate(element => (element as HTMLElement).hidden = false);
  await settleFrames(page);
  expect(await motionCount(page, '#empty')).toBe(0);
  await expect(empty.getByRole('button', { name: 'Create local draft' })).toBeVisible();
});

test('state materials wrap long content inside narrow cards and retain on-accent contrast', async ({ page }) => {
  await fixture(page);
  await page.evaluate(() => {
    for (const id of ['tag', 'image', 'loading', 'empty']) (document.getElementById(id) as HTMLElement).style.inlineSize = '140px';
    document.querySelector('#tag-content')!.textContent = 'Averylongunbrokencategorythatmustfitthenarrowticket';
    document.querySelector('#loading')!.setAttribute('label', 'Averylongunbrokenoperationlabelthatmustwrap');
    document.querySelector('#empty')!.setAttribute('heading', 'Averylongunbrokenemptyheadingthatmustwrap');
    document.querySelector('#empty')!.setAttribute('description', 'Averylongunbrokendescriptionthatmustnotwidenthecard');
    document.querySelector('#image-fallback')!.textContent = 'Averylongunbrokenfallbackthatmuststaywithintheframe';
    const tag = document.querySelector<HTMLElement>('#tag')!;
    tag.style.setProperty('--koma-ink', '#fffef8');
    tag.style.setProperty('--koma-accent-ink', 'rgb(24, 32, 16)');
  });
  for (const id of ['tag', 'image', 'loading', 'empty']) {
    expect(await page.locator(`#${id}`).evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  }
  await expect(page.locator('#tag').locator('[part="tag"]')).toHaveCSS('color', 'rgb(24, 32, 16)');
});
