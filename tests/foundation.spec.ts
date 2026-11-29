import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window { foundationMotion: (value: 'full' | 'subtle' | 'off') => void }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/foundation-fixture.html');
  await page.waitForFunction(() => ['icon', 'typography', 'link', 'divider', 'space', 'flex', 'grid'].every(name => customElements.get(`koma-${name}`)) && typeof window.foundationMotion === 'function');
}

async function settleFrames(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
  });
}

async function settleLayout(page: Page, selector: string): Promise<void> {
  await settleFrames(page);
  await page.locator(selector).evaluate(async element => {
    const animations = new Set([...element.getAnimations({ subtree: true }), ...(element.shadowRoot?.getAnimations() || [])]);
    await Promise.all([...animations].map(animation => animation.finished.catch(() => {})));
  });
}

async function gridColumns(page: Page, id = 'grid'): Promise<number> {
  return page.locator(`#${id}`).evaluate(element => getComputedStyle(element.shadowRoot!.querySelector('[part="base"]')!).gridTemplateColumns.split(/\s+/).length);
}

test('icons are decorative by default and label creates one named image', async ({ page }) => {
  await fixture(page);
  await expect(page.locator('#decorative-icon').getByRole('img')).toHaveCount(0);
  await expect(page.locator('#named-icon').getByRole('img', { name: 'Scheduled date' })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Read notes', exact: true })).toHaveCount(1);
  await page.locator('#named-icon').evaluate(element => {
    element.setAttribute('name', 'edit');
    element.setAttribute('label', '<Edit "notes">');
  });
  await expect(page.locator('#named-icon').getByRole('img')).toHaveAccessibleName('<Edit "notes">');
  expect(await page.locator('#named-icon').evaluate(element => element.shadowRoot!.querySelectorAll('svg').length)).toBe(1);
  await page.locator('#named-icon').evaluate(element => element.setAttribute('label', '   '));
  await expect(page.locator('#named-icon').getByRole('img')).toHaveCount(0);
  await page.locator('#decorative-icon').evaluate(element => element.setAttribute('label', 'Search notes'));
  await expect(page.locator('#decorative-icon').getByRole('img', { name: 'Search notes' })).toHaveCount(1);
});

test('typography uses native headings and paragraphs while preserving slotted nodes', async ({ page }) => {
  await fixture(page);
  const heading = page.locator('#heading');
  await expect(heading.getByRole('heading', { name: 'A real section heading', level: 2 })).toHaveCount(1);
  await expect(page.locator('#default-heading').getByRole('heading', { level: 2 })).toHaveCount(1);
  expect(await page.locator('#paragraph').evaluate(element => element.shadowRoot!.querySelector('p')?.localName)).toBe('p');
  await expect(page.locator('#paragraph')).toHaveText('A real paragraph with original emphasis.');
  const original = await page.locator('#heading-content').elementHandle();
  await heading.evaluate(element => {
    element.setAttribute('level', '4');
    element.setAttribute('variant', 'caption');
  });
  await expect(heading.getByRole('heading', { level: 4 })).toHaveCount(1);
  expect(await heading.evaluate((element, node) => element.firstElementChild === node, original)).toBe(true);
  await page.locator('#heading-content').click();
  await expect(page.locator('#heading-clicks')).toHaveText('1');
  await heading.evaluate(element => {
    element.setAttribute('level', '7');
    element.setAttribute('variant', 'body');
  });
  await expect(heading.getByRole('heading')).toHaveCount(0);
  expect(await heading.evaluate(element => element.shadowRoot!.querySelector('p') !== null)).toBe(true);
  await page.locator('#heading-content').click();
  await expect(page.locator('#heading-clicks')).toHaveText('2');
  await original?.dispose();
});

test('real links navigate by pointer, Enter and click() with one normal click event', async ({ page }) => {
  await fixture(page);
  const link = page.locator('#local-link');
  await link.getByRole('link', { name: 'Open local target' }).click();
  await expect(page).toHaveURL(/#link-target$/);
  await expect(page.locator('#link-clicks')).toHaveText('1');
  await page.evaluate(() => history.replaceState(null, '', location.pathname));
  await link.evaluate(element => (element as HTMLElement).focus());
  await expect(link.getByRole('link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#link-target$/);
  await expect(page.locator('#link-clicks')).toHaveText('2');
  await page.evaluate(() => history.replaceState(null, '', location.pathname));
  await link.evaluate(element => (element as HTMLElement).click());
  await expect(page).toHaveURL(/#link-target$/);
  await expect(page.locator('#link-clicks')).toHaveText('3');
});

test('a consumer can cancel native navigation without duplicate synthetic clicks', async ({ page }) => {
  await fixture(page);
  const url = page.url();
  const link = page.locator('#cancel-link');
  await link.getByRole('link').click();
  await expect(page).toHaveURL(url);
  await expect(page.locator('#cancel-clicks')).toHaveText('1');
  await link.evaluate(element => (element as HTMLElement).click());
  await expect(page).toHaveURL(url);
  await expect(page.locator('#cancel-clicks')).toHaveText('2');
});

test('disabled links cannot navigate or take focus and regain their current href on enable', async ({ page }) => {
  await fixture(page);
  const host = page.locator('#disabled-link');
  await host.evaluate(element => element.setAttribute('tabindex', '0'));
  await expect(host).toHaveAttribute('tabindex', '-1');
  const link = host.getByRole('link', { name: 'Unavailable destination' });
  await expect(link).toBeDisabled();
  await expect(link).not.toHaveAttribute('href');
  await page.locator('#before-disabled').focus();
  await host.evaluate(element => {
    (element as HTMLElement).focus();
    element.shadowRoot!.querySelector('a')!.focus();
    (element as HTMLElement).click();
    element.shadowRoot!.querySelector('a')!.click();
  });
  await expect(page.locator('#before-disabled')).toBeFocused();
  expect(new URL(page.url()).hash).toBe('');
  await page.keyboard.press('Tab');
  await expect(page.locator('#after-disabled')).toBeFocused();
  await link.click({ force: true });
  expect(new URL(page.url()).hash).toBe('');
  await host.evaluate(element => element.setAttribute('href', '#link-target'));
  await expect(link).not.toHaveAttribute('href');
  await host.evaluate(element => element.removeAttribute('disabled'));
  await expect(link).toHaveAttribute('href', '#link-target');
  await expect(host).toHaveAttribute('tabindex', '0');
  await host.evaluate(element => (element as HTMLElement).focus());
  await expect(link).toBeFocused();
  await host.evaluate(element => element.setAttribute('disabled', ''));
  await expect(link).not.toBeFocused();
  await host.evaluate(element => element.removeAttribute('disabled'));
  await link.click();
  await expect(page).toHaveURL(/#link-target$/);
});

test('blank-target links protect opener and preserve other rel tokens', async ({ page }) => {
  await fixture(page);
  const link = page.locator('#new-context').getByRole('link');
  const rel = (await link.getAttribute('rel'))!.split(/\s+/);
  expect(rel).toEqual(expect.arrayContaining(['external', 'noopener', 'noreferrer']));
  expect(rel).not.toContain('opener');
  const popupPromise = page.waitForEvent('popup');
  await link.click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  await expect(popup).toHaveURL(/opened=link#link-target$/);
  await popup.close();
  await page.locator('#new-context').evaluate(element => element.removeAttribute('target'));
  await expect(link).toHaveAttribute('rel', 'external opener');
});

test('download passes through to a real same-origin browser download', async ({ page }) => {
  await fixture(page);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-link').getByRole('link').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('foundation-example.html');
  expect(download.url()).toContain('/tests/foundation-fixture.html');
  expect(new URL(page.url()).hash).toBe('');
});

test('divider orientation is reflected in separator semantics and logical dimensions', async ({ page }) => {
  await fixture(page);
  const horizontal = page.locator('#horizontal-divider').getByRole('separator');
  const vertical = page.locator('#vertical-divider').getByRole('separator');
  await expect(horizontal).toHaveAttribute('aria-orientation', 'horizontal');
  await expect(vertical).toHaveAttribute('aria-orientation', 'vertical');
  const dimensions = await vertical.boundingBox();
  expect(dimensions).not.toBeNull();
  expect(dimensions!.height).toBeGreaterThan(dimensions!.width);
  await page.locator('#vertical-divider').evaluate(element => element.setAttribute('orientation', 'diagonal'));
  await expect(vertical).toHaveAttribute('aria-orientation', 'horizontal');
});

test('layouts validate attributes, apply spacing and retain consumer DOM and listeners', async ({ page }) => {
  await fixture(page);
  const button = await page.locator('#owned-button').elementHandle();
  const consumerMargin = await page.locator('#space-owned').evaluate(element => getComputedStyle(element).margin);
  await page.locator('#flex').evaluate(element => {
    element.setAttribute('direction', 'column');
    element.setAttribute('wrap', 'wrap-reverse');
    element.setAttribute('align', 'end');
    element.setAttribute('justify', 'evenly');
    element.setAttribute('gap', 'lg');
  });
  await settleLayout(page, '#flex');
  const column = await page.locator('#flex').evaluate(element => [...element.children].map(child => {
    const { left, top, right, bottom } = child.getBoundingClientRect();
    return { left, top, right, bottom };
  }));
  expect(column[1].top - column[0].bottom).toBeCloseTo(24, 0);
  expect(column[2].top - column[1].bottom).toBeCloseTo(24, 0);
  await page.locator('#flex').evaluate(element => {
    for (const name of ['direction', 'wrap', 'align', 'justify', 'gap']) element.setAttribute(name, 'invalid');
  });
  await settleLayout(page, '#flex');
  const row = await page.locator('#flex').evaluate(element => [...element.children].map(child => {
    const { left, top, right, bottom } = child.getBoundingClientRect();
    return { left, top, right, bottom };
  }));
  expect(row[0].top).toBeCloseTo(row[1].top, 0);
  expect(row[1].top).toBeCloseTo(row[2].top, 0);
  expect(row[1].left - row[0].right).toBeCloseTo(16, 0);
  expect(row[2].left - row[1].right).toBeCloseTo(16, 0);
  expect(await page.locator('#flex').evaluate((element, node) => element.lastElementChild === node, button)).toBe(true);
  await page.locator('#owned-button').click();
  await expect(page.locator('#owned-clicks')).toHaveText('1');
  await page.locator('#space').evaluate(element => element.setAttribute('gap', 'invalid'));
  expect(await page.locator('#space').evaluate(element => getComputedStyle(element.shadowRoot!.querySelector('[part="base"]')!).gap)).toBe('8px');
  expect(await page.locator('#space-owned').evaluate(element => getComputedStyle(element).margin)).toBe(consumerMargin);
  await page.locator('#space').evaluate(element => element.style.setProperty('--koma-space-6', '30px'));
  await page.locator('#space').evaluate(element => element.setAttribute('gap', 'lg'));
  expect(await page.locator('#space').evaluate(element => getComputedStyle(element.shadowRoot!.querySelector('[part="base"]')!).gap)).toBe('30px');
  await page.locator('#grid').evaluate(element => {
    element.setAttribute('columns', '99');
    element.setAttribute('min-width', '-10px');
    element.setAttribute('gap', 'invalid');
    const child = document.createElement('article');
    child.className = 'tile';
    child.textContent = 'Dynamically added real card';
    element.append(child);
  });
  await expect(page.locator('#grid').getByText('Dynamically added real card')).toBeVisible();
  expect(await page.locator('#grid').evaluate(element => {
    const style = getComputedStyle(element.shadowRoot!.querySelector('[part="base"]')!);
    return [style.gap, style.getPropertyValue('--_grid-min').trim()];
  })).toEqual(['16px', '14rem']);
  await button?.dispose();
});

test('space wraps real items and grid responds to its container with a maximum column count', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await fixture(page);
  expect(await gridColumns(page)).toBe(3);
  expect(await page.locator('#space').evaluate(element => {
    const children = [...element.children];
    return new Set(children.map(child => Math.round(child.getBoundingClientRect().top))).size;
  })).toBeGreaterThan(1);
  await page.locator('#grid').evaluate(element => element.style.inlineSize = '180px');
  expect(await gridColumns(page)).toBe(1);
  await page.locator('#grid').evaluate(element => {
    element.style.removeProperty('inline-size');
    element.setAttribute('columns', '2');
  });
  expect(await gridColumns(page)).toBe(2);
});

test('RTL ordering and long content remain contained on narrow screens', async ({ page }) => {
  await fixture(page);
  for (const [firstId, lastId] of [['rtl-first', 'rtl-last'], ['rtl-grid-first', 'rtl-grid-last']]) {
    const first = await page.locator(`#${firstId}`).boundingBox();
    const last = await page.locator(`#${lastId}`).boundingBox();
    expect(first!.x).toBeGreaterThan(last!.x);
  }
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await gridColumns(page)).toBe(1);
    for (const id of ['space', 'flex', 'grid', 'long-typography', 'rtl-flex', 'rtl-grid']) {
      const dimensions = await page.locator(`#${id}`).evaluate(element => {
        const base = element.shadowRoot!.querySelector('[part="base"], [part="text"]') as HTMLElement;
        const rect = element.getBoundingClientRect();
        return { scroll: base.scrollWidth, client: base.clientWidth, start: rect.left, end: rect.right, viewport: document.documentElement.clientWidth };
      });
      expect(dimensions.scroll, id).toBeLessThanOrEqual(dimensions.client + 1);
      expect(dimensions.start, id).toBeGreaterThanOrEqual(0);
      expect(dimensions.end, id).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('editorial marks and ink cues are authored inside the component, without mount or typing animation', async ({ page }) => {
  await fixture(page);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  const hierarchy = await page.locator('#heading').evaluate(element => {
    const heading = element.shadowRoot!.querySelector('[part="text"]')!;
    const style = getComputedStyle(heading);
    const mark = getComputedStyle(heading.querySelector('[aria-hidden="true"]')!);
    return { weight: Number(style.fontWeight), size: Number.parseFloat(style.fontSize), mark: mark.display, border: style.borderWidth };
  });
  expect(hierarchy.weight).toBeGreaterThanOrEqual(700);
  expect(hierarchy.size).toBeGreaterThan(24);
  expect(hierarchy.mark).not.toBe('none');
  expect(hierarchy.border).toBe('0px');
  await page.locator('#heading-content').evaluate(element => { element.textContent = 'Updated consumer copy'; });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.locator('#heading').evaluate(element => {
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
    element.setAttribute('level', '3');
  });
  expect(await page.locator('#heading').evaluate(element => element.shadowRoot!.getAnimations().map(animation => ((animation.effect as KeyframeEffect).target as Element)?.getAttribute('aria-hidden')))).toEqual(['true']);
  await page.locator('#heading').evaluate(element => element.setAttribute('motion', 'off'));
  expect(await page.locator('#heading').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
});

test('icon redraws only changed drawings and divider only changes effective orientation', async ({ page }) => {
  await fixture(page);
  for (const id of ['decorative-icon', 'horizontal-divider']) await page.locator(`#${id}`).evaluate(element => (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15'));
  await page.locator('#decorative-icon').evaluate(element => element.setAttribute('name', 'check'));
  expect(await page.locator('#decorative-icon').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(1);
  await page.locator('#decorative-icon').evaluate(element => element.setAttribute('label', 'Saved drawing'));
  expect(await page.locator('#decorative-icon').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await page.locator('#horizontal-divider').evaluate(element => element.setAttribute('orientation', 'vertical'));
  expect(await page.locator('#horizontal-divider').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(1);
  await expect(page.locator('#horizontal-divider').getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
  await page.locator('#horizontal-divider').evaluate(element => element.setAttribute('motion', 'off'));
  expect(await page.locator('#horizontal-divider').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await page.locator('#decorative-icon').evaluate(element => {
    element.setAttribute('name', 'search');
    element.remove();
    document.querySelector('main')!.append(element);
  });
  expect(await page.locator('#decorative-icon').evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
});

test('link ink responds without replacing the real anchor and uses on-accent ink in a dark theme', async ({ page }) => {
  await fixture(page);
  const host = page.locator('#cancel-link');
  await host.evaluate(element => {
    const style = (element as HTMLElement).style;
    style.setProperty('--koma-ink', '#fffef8');
    style.setProperty('--koma-paper', '#202820');
    style.setProperty('--koma-accent-ink', '#202820');
    style.setProperty('--koma-motion-rate', '.15');
  });
  const anchor = await host.getByRole('link').elementHandle();
  await host.getByRole('link').hover();
  expect(await host.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(1);
  expect(await host.getByRole('link').evaluate(element => getComputedStyle(element).color)).toBe('rgb(32, 40, 32)');
  const before = page.url();
  await host.getByRole('link').click();
  await expect(page).toHaveURL(before);
  await expect(page.locator('#cancel-clicks')).toHaveText('1');
  expect(await host.evaluate((element, original) => element.shadowRoot!.querySelector('a') === original, anchor)).toBe(true);
  await host.evaluate(element => element.setAttribute('disabled', ''));
  expect(await host.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await expect(host.getByRole('link')).not.toHaveAttribute('href');
  await anchor?.dispose();
});

test('bounded reflows animate real layout children without frames, style writes or focus loss', async ({ page }) => {
  await fixture(page);
  for (const [id, name, value] of [['space', 'gap', 'xl'], ['flex', 'direction', 'column'], ['grid', 'columns', '1']]) {
    const host = page.locator(`#${id}`);
    const original = await host.evaluate(element => {
      (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
      const child = element.firstElementChild as HTMLElement;
      child.style.transform = 'rotate(-2deg)';
      child.style.translate = '3px 1px';
      return [...element.children].map(node => node.getAttribute('style'));
    });
    const first = await host.locator(':scope > *').first().elementHandle();
    if (id === 'flex') await page.locator('#owned-button').focus();
    await host.evaluate((element, change) => element.setAttribute(change.name, change.value), { name, value });
    await settleFrames(page);
    const state = await host.evaluate(element => ({
      count: element.getAnimations({ subtree: true }).length,
      styles: [...element.children].map(node => node.getAttribute('style')),
      border: getComputedStyle(element.shadowRoot!.querySelector('[part="base"]')!).borderWidth,
    }));
    expect(state.count, id).toBeGreaterThan(0);
    expect(state.count, id).toBeLessThanOrEqual(24);
    expect(state.styles, id).toEqual(original);
    expect(state.border, id).toBe('0px');
    expect(await host.evaluate((element, node) => element.firstElementChild === node, first)).toBe(true);
    if (id === 'flex') await expect(page.locator('#owned-button')).toBeFocused();
    await host.evaluate(element => element.setAttribute('motion', 'off'));
    expect(await host.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
    expect(await host.evaluate(element => [...element.children].map(node => node.getAttribute('style')))).toEqual(original);
    await first?.dispose();
  }
  await page.locator('#owned-button').click();
  await expect(page.locator('#owned-clicks')).toHaveText('1');
});

test('grid reflow starts at complete previous boxes, keeps glyphs unscaled and carries following content', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await fixture(page);
  await page.locator('#grid').evaluate(element => {
    const first = element.firstElementChild as HTMLElement;
    first.style.boxSizing = 'content-box';
    first.style.padding = '9px 13px';
    first.style.translate = '3px 1px';
    const action = document.createElement('button');
    action.id = 'grid-owned-action';
    action.textContent = 'Keep grid focus';
    first.append(action);
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
  });
  await page.locator('#grid-owned-action').focus();
  const result = await page.locator('#grid').evaluate(async element => {
    const children = [...element.children];
    const originalStyles = children.map(child => child.getAttribute('style'));
    const glyph = document.createRange();
    glyph.setStart(children[0]!.firstChild!, 0);
    glyph.setEnd(children[0]!.firstChild!, 1);
    const snapshot = () => ({
      boxes: children.map(child => {
        const { x, y, width, height } = child.getBoundingClientRect();
        return { x, y, width, height };
      }),
      follower: document.querySelector('#rtl-flex')!.getBoundingClientRect().top,
      glyph: glyph.getBoundingClientRect().width,
    });
    const before = snapshot();
    element.setAttribute('columns', '2');
    const ready = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => ready.resolve()));
    await ready.promise;
    const animations = new Set([...element.getAnimations({ subtree: true }), ...element.shadowRoot!.getAnimations()]);
    for (const animation of animations) { animation.pause(); animation.currentTime = 0; }
    const start = snapshot();
    for (const animation of animations) animation.currentTime = Number(animation.effect!.getTiming().duration) * .35;
    const middle = snapshot();
    for (const animation of animations) animation.finish();
    const end = snapshot();
    return {
      before, start, middle, end, originalStyles,
      styles: children.map(child => child.getAttribute('style')),
      retained: children.every((child, index) => element.children[index] === child),
    };
  });
  for (const [index, box] of result.before.boxes.entries()) {
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(result.start.boxes[index]![key] - box[key]), `${index} ${key}`).toBeLessThan(1);
  }
  expect(result.start.follower).toBeCloseTo(result.before.follower, 0);
  expect(result.middle.follower).toBeGreaterThan(Math.min(result.before.follower, result.end.follower) + .1);
  expect(result.middle.follower).toBeLessThan(Math.max(result.before.follower, result.end.follower) - .1);
  const widths = [result.before.boxes[0]!.width, result.end.boxes[0]!.width];
  expect(result.middle.boxes[0]!.width).toBeGreaterThan(Math.min(...widths) + .1);
  expect(result.middle.boxes[0]!.width).toBeLessThan(Math.max(...widths) - .1);
  expect(result.middle.glyph).toBeCloseTo(result.before.glyph, 1);
  expect(result.styles).toEqual(result.originalStyles);
  expect(result.retained).toBe(true);
  await expect(page.locator('#grid-owned-action')).toBeFocused();
  expect(await gridColumns(page)).toBe(2);
});

for (const direction of ['ltr', 'rtl']) {
  test(`grid reversal resumes its current boxes and responsive resize releases all effects in ${direction}`, async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    await fixture(page);
    const grid = page.locator('#grid');
    await grid.evaluate((element, direction) => {
      element.setAttribute('dir', direction);
      (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
    }, direction);
    const result = await grid.evaluate(async element => {
      const children = [...element.children];
      const snapshot = () => children.map(child => {
        const { x, y, width, height } = child.getBoundingClientRect();
        return { x, y, width, height };
      });
      element.setAttribute('columns', '2');
      const started = Promise.withResolvers<void>();
      requestAnimationFrame(() => requestAnimationFrame(() => started.resolve()));
      await started.promise;
      const previous = new Set([...element.getAnimations({ subtree: true }), ...element.shadowRoot!.getAnimations()]);
      for (const animation of previous) {
        animation.pause();
        animation.currentTime = Number(animation.effect!.getTiming().duration) * .35;
      }
      const before = snapshot();
      element.setAttribute('columns', '3');
      const reversed = Promise.withResolvers<void>();
      requestAnimationFrame(() => requestAnimationFrame(() => reversed.resolve()));
      await reversed.promise;
      const current = new Set([...element.getAnimations({ subtree: true }), ...element.shadowRoot!.getAnimations()]);
      for (const animation of current) { animation.pause(); animation.currentTime = 0; }
      return { before, start: snapshot(), cancelled: [...previous].every(animation => animation.playState === 'idle') };
    });
    expect(result.cancelled).toBe(true);
    for (const [index, box] of result.before.entries()) {
      for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(result.start[index]![key] - box[key]), `${index} ${key}`).toBeLessThan(1);
    }
    await page.setViewportSize({ width: 700, height: 900 });
    await expect.poll(() => grid.evaluate(element => new Set([...element.getAnimations({ subtree: true }), ...element.shadowRoot!.getAnimations()]).size)).toBe(0);
    expect(await gridColumns(page)).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}


test('layout cleanup owns detached child effects and reconnects quietly, with a bounded large-child fallback', async ({ page }) => {
  await fixture(page);
  const grid = page.locator('#grid');
  await grid.evaluate(element => {
    (element as HTMLElement).style.setProperty('--koma-motion-rate', '.15');
    element.setAttribute('columns', '1');
  });
  await settleFrames(page);
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  const removed = await grid.evaluate(async element => {
    const child = element.children[1]!;
    const animation = child.getAnimations()[0]!;
    child.remove();
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
    return { animation: animation.playState, remaining: child.getAnimations({ subtree: true }).length, surface: element.shadowRoot!.getAnimations().length };
  });
  expect(removed).toEqual({ animation: 'idle', remaining: 0, surface: 0 });
  await grid.evaluate(element => {
    element.remove();
    element.setAttribute('columns', '2');
    document.querySelector('main')!.append(element);
  });
  await settleFrames(page);
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await grid.evaluate(element => element.setAttribute('gap', 'xl'));
  await settleFrames(page);
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  await grid.evaluate(element => element.setAttribute('gap', 'xl'));
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await grid.evaluate(element => element.setAttribute('gap', 'lg'));
  await settleFrames(page);
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  await grid.evaluate(element => element.setAttribute('hidden', ''));
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await grid.evaluate(element => {
    element.removeAttribute('hidden');
    for (let index = 0; index < 80; index++) {
      const child = document.createElement('span');
      child.textContent = `Real consumer ${index}`;
      element.append(child);
    }
    element.setAttribute('columns', '4');
  });
  await settleFrames(page);
  expect(await grid.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await grid.locator(':scope > *').count()).toBeGreaterThan(80);
});

test('foundation configuration motion honors subtle, active policy changes and system reduction', async ({ page }) => {
  await fixture(page);
  await page.evaluate(() => {
    document.body.style.setProperty('--koma-motion-rate', '.15');
    window.foundationMotion('subtle');
    for (const [id, name, value] of [
      ['decorative-icon', 'name', 'check'], ['heading', 'level', '3'], ['horizontal-divider', 'orientation', 'vertical'],
      ['space', 'gap', 'xl'], ['flex', 'direction', 'column'], ['grid', 'columns', '1'],
    ]) document.getElementById(id)!.setAttribute(name, value);
  });
  await settleFrames(page);
  for (const id of ['decorative-icon', 'heading', 'horizontal-divider', 'space', 'flex', 'grid']) {
    expect(await page.locator(`#${id}`).evaluate(element => element.getAnimations({ subtree: true }).length + element.shadowRoot!.getAnimations().length), id).toBeGreaterThan(0);
  }
  await page.evaluate(() => window.foundationMotion('off'));
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.evaluate(() => {
    window.foundationMotion('full');
    for (const [id, name, value] of [
      ['decorative-icon', 'name', 'search'], ['heading', 'level', '2'], ['horizontal-divider', 'orientation', 'horizontal'],
      ['space', 'gap', 'md'], ['flex', 'direction', 'row'], ['grid', 'columns', '3'],
    ]) document.getElementById(id)!.setAttribute(name, value);
  });
  await settleFrames(page);
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.locator('#grid').evaluate(element => element.setAttribute('columns', '1'));
  await settleFrames(page);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
