import { expect, test, type Page } from '@playwright/test';
import type { KomaTable } from '../src/components/table.js';

async function gallery(page: Page, width: number, theme = 'light'): Promise<void> {
  await page.setViewportSize({ width, height: 960 });
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByLabel('选择外观').selectOption(theme);
}

async function tableFits(page: Page): Promise<void> {
  const result = await page.locator('#component-table koma-table').evaluate(element => {
    const root = element.shadowRoot!;
    const region = root.querySelector<HTMLElement>('[part="region"]')!;
    const bounds = region.getBoundingClientRect();
    const controls = [...root.querySelectorAll<HTMLElement>('th, td, tbody button')].map(node => node.getBoundingClientRect()).filter(rect => rect.width && rect.height);
    return {
      overflow: region.scrollWidth - region.clientWidth,
      hiddenOverflow: getComputedStyle(region).overflowX === 'hidden',
      outside: controls.some(rect => rect.left < bounds.left - 1 || rect.right > bounds.right + 1),
      documentOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(result).toEqual({ overflow: 0, hiddenOverflow: false, outside: false, documentOverflow: 0 });
}

for (const width of [320, 390, 842, 1440]) {
  test(`three-column ledger fits its actual gallery card at ${width}px`, async ({ page }) => {
    await gallery(page, width);
    const table = page.locator('#component-table koma-table');
    await table.scrollIntoViewIfNeeded();
    await expect(table.getByRole('columnheader')).toHaveCount(3);
    await tableFits(page);
    const columnWidths = await table.locator('th').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width));
    expect(await table.locator('th button').evaluateAll(buttons => buttons.every(button => {
      const labelElement = button.querySelector('.header-label')!;
      const label = labelElement.getBoundingClientRect();
      const marker = button.querySelector('.marker')!.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(labelElement);
      return text.getClientRects().length === 1 && Math.abs(label.top + label.height / 2 - marker.top - marker.height / 2) < 1;
    }))).toBe(true);
    expect(await table.locator('tbody tr td:first-child, tbody button').evaluateAll(cells => cells.every(cell => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getClientRects().length === 1;
    }))).toBe(true);
    const detail = table.getByRole('button', { name: '纸上计划的详情', exact: true });
    await detail.click();
    await expect(detail).toHaveAttribute('aria-expanded', 'true');
    await expect(table.getByText('整理需求，留下下一步的空间。', { exact: true })).toBeVisible();
    await tableFits(page);
    const expandedWidths = await table.locator('th').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width));
    expect(expandedWidths.every((width, index) => Math.abs(width - columnWidths[index]!) < 1)).toBe(true);
    await detail.click();
    await expect(detail).toHaveAttribute('aria-expanded', 'false');
  });
}

test('compact dark ledger keeps all three cells and actions inside its card', async ({ page }) => {
  await gallery(page, 390, 'dark');
  await page.getByLabel('选择预览密度').selectOption('compact');
  await page.locator('#component-table').scrollIntoViewIfNeeded();
  await tableFits(page);
});

test('native columns give text room while keeping numbers compact and aligned', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/tests/data-fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-data-ready', 'true');
  const table = page.locator('#table');
  await table.evaluate(element => {
    const consumer = element as KomaTable;
    consumer.style.inlineSize = '320px';
    consumer.columns = [
      { key: 'title', label: 'Consumer work item with a descriptive heading', sortable: true },
      { key: 'quantity', label: 'Qty', align: 'end', sortable: true },
      { key: 'command', label: 'Action', render: () => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Open';
        return button;
      } },
    ];
    consumer.rows = [
      { id: 'one', title: 'Quarterly planning', quantity: 1234 },
      { id: 'two', title: 'Design review', quantity: 7 },
    ];
  });
  const layout = await table.evaluate(element => {
    const root = element.shadowRoot!;
    const widths = [...root.querySelectorAll('th')].map(cell => cell.getBoundingClientRect().width);
    const numeric = [...root.querySelectorAll<HTMLElement>('td[data-numeric]')];
    const ends = numeric.map(cell => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getBoundingClientRect().right;
    });
    const region = root.querySelector<HTMLElement>('[part="region"]')!;
    const label = root.querySelector('.header-label')!;
    const marker = root.querySelector('.marker')!.getBoundingClientRect();
    const labelBounds = label.getBoundingClientRect();
    const labelText = document.createRange();
    labelText.selectNodeContents(label);
    return {
      textWidth: widths[0]!, numericWidth: widths[1]!, actionWidth: widths[2]!,
      aligned: Math.abs(ends[0]! - ends[1]!) < 1,
      tabular: numeric.every(cell => getComputedStyle(cell).fontVariantNumeric.includes('tabular-nums')),
      headerWraps: labelText.getClientRects().length > 1,
      markerAdjacent: marker.left >= labelBounds.right && Math.abs(labelBounds.top + labelBounds.height / 2 - marker.top - marker.height / 2) < 1,
      overflow: region.scrollWidth - region.clientWidth,
    };
  });
  expect(layout.textWidth).toBeGreaterThan(layout.numericWidth * 1.5);
  expect(layout.textWidth).toBeGreaterThan(layout.actionWidth);
  expect(layout.aligned).toBe(true);
  expect(layout.tabular).toBe(true);
  expect(layout.headerWraps).toBe(true);
  expect(layout.markerAdjacent).toBe(true);
  expect(layout.overflow).toBe(0);
});

test('explicitly wide public table parts remain genuinely scrollable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/tests/data-fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-data-ready', 'true');
  await page.addStyleTag({ content: '#table::part(table) { min-inline-size: 48rem; }' });
  const region = page.locator('#table').getByRole('region');
  expect(await region.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
  await region.evaluate(node => { node.scrollLeft = node.scrollWidth; });
  expect(await region.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('sorting commits native row order before motion and quiet writes cancel it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/tests/data-fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-data-ready', 'true');
  const table = page.locator('#table');
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await table.locator('tbody tr').evaluateAll(rows => rows.map(row => row.querySelector('td')!.textContent))).toEqual(['Beta', 'Gamma', 'Alpha']);
  expect(await table.evaluate(element => element.shadowRoot!.getAnimations().some(animation => animation.playState === 'running'))).toBe(true);
  await table.evaluate(element => { (element as KomaTable).sort = null; });
  expect(await table.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await table.evaluate(element => element.setAttribute('motion', 'subtle'));
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await table.evaluate(element => element.shadowRoot!.getAnimations().some(animation => (animation.effect as KeyframeEffect).target?.tagName === 'TR'))).toBe(false);
  await table.evaluate(element => element.setAttribute('motion', 'off'));
  expect(await table.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await expect(table.getByRole('columnheader', { name: 'Tasks', exact: true })).toHaveAttribute('aria-sort', 'ascending');
});

test('a caller overriding sort in its event keeps the final pose and value authoritative', async ({ page }) => {
  await page.goto('/tests/data-fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-data-ready', 'true');
  const table = page.locator('#table');
  await table.evaluate(element => element.addEventListener('sort', () => { (element as KomaTable).sort = null; }, { once: true }));
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await table.evaluate(element => (element as KomaTable).sort)).toBeNull();
  expect(await table.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  expect(await table.locator('tbody tr').evaluateAll(rows => rows.map(row => row.querySelector('td')!.textContent))).toEqual(['Alpha', 'Beta', 'Gamma']);
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    test(`@visual actual ledger gallery card ${theme} at ${width}px`, async ({ page }) => {
      await gallery(page, width, theme);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('#component-table')).toHaveScreenshot(`ledger-gallery-${theme}-${width}.png`);
    });
  }
}
