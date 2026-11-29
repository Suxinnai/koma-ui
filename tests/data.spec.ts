import { expect, test, type Page } from '@playwright/test';
import type { KomaTable } from '../src/components/table.js';
import type { KomaTree } from '../src/components/tree.js';
import type { KomaList } from '../src/components/list.js';

declare global {
  interface Window {
    dataEvents: { id: string; type: string; detail: unknown }[];
    dataRows: { id: string; name: string; rank: number; notes: string }[];
    dataRenderCount: number;
  }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/data-fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-data-ready', 'true');
}

async function rowOrder(page: Page): Promise<string[]> {
  return page.locator('#table tbody tr').evaluateAll(rows => rows.map(row => row.querySelector('td')!.textContent!));
}

test('native table sorting is accessible and never mutates supplied arrays', async ({ page }) => {
  await fixture(page);
  const table = page.locator('#table');
  await expect(table.getByRole('table', { name: 'Project progress' })).toBeVisible();
  await expect(table.getByRole('region', { name: 'Project progress — scrollable table' })).toHaveAttribute('tabindex', '0');
  await expect(table.locator('th')).toHaveCount(4);
  expect(await table.locator('th').evaluateAll(headers => headers.every(header => header.getAttribute('scope') === 'col'))).toBe(true);
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await rowOrder(page)).toEqual(['Beta', 'Gamma', 'Alpha']);
  await expect(table.getByRole('columnheader', { name: 'Tasks' })).toHaveAttribute('aria-sort', 'ascending');
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await rowOrder(page)).toEqual(['Alpha', 'Gamma', 'Beta']);
  await expect(table.getByRole('columnheader', { name: 'Tasks' })).toHaveAttribute('aria-sort', 'descending');
  expect(await page.evaluate(() => window.dataRows.map(row => row.id))).toEqual(['a', 'b', 'c']);
  expect(await page.evaluate(() => window.dataEvents)).toEqual([
    { id: 'table', type: 'sort', detail: { key: 'rank', direction: 'ascending' } },
    { id: 'table', type: 'sort', detail: { key: 'rank', direction: 'descending' } },
  ]);
  await table.evaluate(element => { (element as KomaTable).sort = null; });
  expect(await rowOrder(page)).toEqual(['Alpha', 'Beta', 'Gamma']);
  expect(await page.evaluate(() => window.dataEvents.length)).toBe(2);
});

test('renderer Nodes retain their listeners, identity and focus through keyed sorting', async ({ page }) => {
  await fixture(page);
  const action = page.locator('#table').getByRole('button', { name: 'Inspect Alpha' });
  const original = await action.elementHandle();
  await action.focus();
  await page.locator('#table').evaluate(element => {
    const table = element as KomaTable;
    table.sort = { key: 'rank', direction: 'ascending' };
  });
  await expect(action).toBeFocused();
  expect(await action.evaluate((node, saved) => node === saved, original)).toBe(true);
  expect(await page.evaluate(() => window.dataRenderCount)).toBe(3);
  await action.click();
  await expect(page.locator('#action-result')).toHaveText('1');
  await expect(action).toHaveAttribute('data-clicked', 'true');
  expect(await page.evaluate(() => window.dataEvents)).toEqual([]);
  await page.locator('#table').evaluate(element => {
    const table = element as KomaTable;
    table.rows = table.rows.filter(row => row.id !== 'a');
  });
  await expect(page.locator('#table').getByRole('region')).toBeFocused();
  await original?.dispose();
});

test('mobile table contains long cells and treats default content as text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await fixture(page);
  const table = page.locator('#table');
  await expect(table.locator('tbody img')).toHaveCount(0);
  await expect(table.locator('tbody tr').first().locator('td').nth(2)).toHaveText('<img src=x onerror="window.unsafeData=true">');
  expect(await table.getByRole('region').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await table.getByRole('region').evaluate(element => { element.scrollLeft = element.scrollWidth; });
  expect(await table.getByRole('region').evaluate(element => element.scrollLeft)).toBe(0);
});

test('table loading and empty states reflect caller state without fabricated rows', async ({ page }) => {
  await fixture(page);
  const table = page.locator('#table');
  await table.evaluate(element => {
    const table = element as KomaTable;
    table.rows = [];
    table.loading = true;
    table.setAttribute('loading-label', 'Reading local records');
  });
  await expect(table.getByRole('status')).toHaveText('Reading local records');
  await expect(table.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  await expect(table.locator('tbody tr')).toHaveCount(0);
  await table.evaluate(element => { (element as KomaTable).loading = false; element.setAttribute('empty-label', 'No local records'); });
  await expect(table.getByRole('status')).toHaveText('No local records');
  await expect(table.getByRole('table')).toHaveAttribute('aria-busy', 'false');
  await expect(table.locator('th')).toHaveCount(4);
});

test('tree keyboard navigation, independent selection and hidden inert collapse are real', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  const projects = tree.getByRole('treeitem', { name: 'Projects', exact: true });
  const drafts = tree.getByRole('treeitem', { name: 'Drafts', exact: true });
  const assets = tree.getByRole('treeitem', { name: 'Assets', exact: true });
  await expect(tree.getByRole('tree', { name: 'Project files' })).toBeVisible();
  await expect(assets).toHaveAttribute('aria-selected', 'true');
  await projects.focus();
  await projects.press('ArrowRight');
  await expect(drafts).toBeFocused();
  await expect(assets).toHaveAttribute('aria-selected', 'true');
  await drafts.press('ArrowRight');
  await expect(drafts).toHaveAttribute('aria-expanded', 'true');
  await drafts.press('ArrowDown');
  const notes = tree.getByRole('treeitem', { name: 'Notes', exact: true });
  await expect(notes).toBeFocused();
  await expect(notes).toHaveAttribute('aria-level', '3');
  await notes.press(' ');
  await expect(notes).toHaveAttribute('aria-selected', 'true');
  await notes.press('ArrowLeft');
  await expect(drafts).toBeFocused();
  await drafts.press('ArrowLeft');
  await expect(drafts).toHaveAttribute('aria-expanded', 'false');
  const group = drafts.locator(':scope > [role="group"]');
  await expect(group).toBeHidden();
  expect(await group.evaluate(element => (element as HTMLElement).inert)).toBe(true);
  await drafts.press('ArrowDown');
  await expect(assets).toBeFocused();
  await assets.press('End');
  await expect(tree.getByRole('treeitem', { name: 'Readme', exact: true })).toBeFocused();
  await tree.getByRole('treeitem', { name: 'Readme', exact: true }).press('Home');
  await expect(projects).toBeFocused();
  const events = await page.evaluate(() => window.dataEvents);
  expect(events).toEqual([
    { id: 'tree', type: 'expand', detail: { values: ['projects', 'drafts'] } },
    { id: 'tree', type: 'change', detail: { value: 'notes' } },
    { id: 'tree', type: 'expand', detail: { values: ['projects'] } },
  ]);
  expect(await tree.evaluate(element => element.getAttribute('value'))).toBe('assets');
});

test('tree folder labels, row space and generous disclosure targets repeatedly toggle without losing nodes', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  const projects = tree.getByRole('treeitem', { name: 'Projects', exact: true });
  const drafts = tree.getByRole('treeitem', { name: 'Drafts', exact: true });
  const notes = tree.locator('[data-value="notes"]');
  const original = await notes.elementHandle();
  await notes.evaluate(element => element.addEventListener('click', () => element.setAttribute('data-listener', 'retained')));
  for (const motion of ['full', 'subtle', 'off']) {
    await tree.evaluate((element, motion) => {
      const tree = element as KomaTree;
      tree.setAttribute('motion', motion);
      tree.expanded = ['projects'];
      tree.value = 'assets';
      window.dataEvents = [];
    }, motion);
    await drafts.locator(':scope > .row > .label').click();
    await expect(drafts).toHaveAttribute('aria-expanded', 'true');
    await expect(drafts).toHaveAttribute('aria-selected', 'true');
    await expect(notes).toBeVisible();
    const group = drafts.locator(':scope > [role="group"]');
    expect(await group.evaluate(element => (element as HTMLElement).inert)).toBe(false);
    await notes.focus();
    const marker = drafts.locator(':scope > .row > .marker');
    const bounds = await marker.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    expect(bounds!.height).toBeGreaterThanOrEqual(36);
    // Hit the chevron side, not just the folder SVG in the marker's center.
    await marker.click({ position: { x: 4, y: 18 } });
    await expect(drafts).toHaveAttribute('aria-expanded', 'false');
    await expect(drafts).toBeFocused();
    await expect(group).toBeHidden();
    expect(await group.evaluate(element => (element as HTMLElement).inert)).toBe(true);
    await expect(notes).toHaveAttribute('tabindex', '-1');
    await marker.click({ position: { x: 30, y: 18 } });
    await expect(notes).toBeVisible();
    const row = drafts.locator(':scope > .row');
    const rowBounds = await row.boundingBox();
    await row.click({ position: { x: rowBounds!.width - 8, y: rowBounds!.height / 2 } });
    await expect(group).toBeHidden();
    await drafts.locator(':scope > .row > .label').click();
    await expect(notes).toBeVisible();
    await notes.locator(':scope > .row > .label').click();
    await expect(notes).toHaveAttribute('aria-selected', 'true');
    await expect(notes).toHaveAttribute('data-listener', 'retained');
    await projects.locator(':scope > .row > .marker').click();
    await expect(drafts).toBeHidden();
    await expect(projects).toBeFocused();
    await expect(notes).toHaveAttribute('aria-selected', 'true');
    await projects.locator(':scope > .row > .marker').click();
    await expect(notes).toBeVisible();
    expect(await notes.evaluate((node, saved) => node === saved, original)).toBe(true);
    await expect(tree.locator('[role="treeitem"][tabindex="0"]')).toHaveCount(1);
    expect(await tree.evaluate(element => element.shadowRoot!.querySelectorAll('.marker[tabindex], .marker button').length)).toBe(0);
    const events = await page.evaluate(() => window.dataEvents);
    expect(events.filter(event => event.type === 'change')).toEqual([
      { id: 'tree', type: 'change', detail: { value: 'drafts' } },
      { id: 'tree', type: 'change', detail: { value: 'notes' } },
    ]);
    expect(events.filter(event => event.type === 'expand').map(event => event.detail)).toEqual([
      { values: ['projects', 'drafts'] }, { values: ['projects'] },
      { values: ['projects', 'drafts'] }, { values: ['projects'] },
      { values: ['projects', 'drafts'] }, { values: ['drafts'] },
      { values: ['drafts', 'projects'] },
    ]);
  }
  await original?.dispose();
});

test('tree Enter activates folders while Space selects and directional focus stays independent', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  const drafts = tree.getByRole('treeitem', { name: 'Drafts', exact: true });
  for (const direction of ['ltr', 'rtl']) {
    await tree.evaluate((element, direction) => {
      const tree = element as KomaTree;
      tree.dir = direction;
      tree.expanded = ['projects'];
      tree.value = 'assets';
      window.dataEvents = [];
    }, direction);
    await drafts.focus();
    await drafts.press(' ');
    await expect(drafts).toHaveAttribute('aria-selected', 'true');
    await expect(drafts).toHaveAttribute('aria-expanded', 'false');
    await drafts.press('Enter');
    await expect(drafts).toHaveAttribute('aria-expanded', 'true');
    await expect(drafts).toBeFocused();
    await drafts.press('Enter');
    await expect(drafts).toHaveAttribute('aria-expanded', 'false');
    const forward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    await drafts.press(forward);
    await expect(drafts).toHaveAttribute('aria-expanded', 'true');
    await drafts.press(forward);
    const notes = tree.getByRole('treeitem', { name: 'Notes', exact: true });
    await expect(notes).toBeFocused();
    await expect(drafts).toHaveAttribute('aria-selected', 'true');
    await notes.press('Enter');
    await expect(notes).toHaveAttribute('aria-selected', 'true');
    await notes.press(backward);
    await expect(drafts).toBeFocused();
    await drafts.press(' ');
    await expect(drafts).toHaveAttribute('aria-selected', 'true');
    await expect(drafts).toHaveAttribute('aria-expanded', 'true');
    await drafts.press(backward);
    await expect(drafts).toHaveAttribute('aria-expanded', 'false');
    const events = await page.evaluate(() => window.dataEvents);
    expect(events.filter(event => event.type === 'change').map(event => event.detail)).toEqual([
      { value: 'drafts' }, { value: 'notes' }, { value: 'drafts' },
    ]);
    expect(events.filter(event => event.type === 'expand').map(event => event.detail)).toEqual([
      { values: ['projects', 'drafts'] }, { values: ['projects'] },
      { values: ['projects', 'drafts'] }, { values: ['projects'] },
    ]);
  }
});

test('tree row activation commits synchronously and quiet caller event overrides stay authoritative', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  await tree.evaluate(element => {
    const tree = element as KomaTree;
    tree.style.setProperty('--koma-motion-rate', '.15');
    tree.addEventListener('change', () => {
      const drafts = tree.shadowRoot!.querySelector<HTMLElement>('[data-value="drafts"]')!;
      const group = drafts.querySelector<HTMLElement>(':scope > [role="group"]')!;
      tree.dataset.activation = JSON.stringify({
        value: tree.value, expanded: drafts.getAttribute('aria-expanded'),
        selected: drafts.getAttribute('aria-selected'), hidden: group.hidden, inert: group.inert,
        focused: tree.shadowRoot!.activeElement === drafts,
      });
      tree.value = 'readme';
      tree.expanded = ['projects'];
    }, { once: true });
    tree.addEventListener('expand', () => {
      tree.value = 'assets';
      tree.expanded = [];
    }, { once: true });
  });
  await tree.getByText('Drafts', { exact: true }).click();
  expect(JSON.parse((await tree.getAttribute('data-activation'))!)).toEqual({
    value: 'drafts', expanded: 'true', selected: 'true', hidden: false, inert: false, focused: true,
  });
  expect(await tree.evaluate(element => {
    const tree = element as KomaTree;
    return { value: tree.value, expanded: tree.expanded, animations: tree.shadowRoot!.getAnimations().length };
  })).toEqual({ value: 'assets', expanded: [], animations: 0 });
  const projects = tree.getByRole('treeitem', { name: 'Projects', exact: true });
  await expect(projects).toHaveAttribute('aria-expanded', 'false');
  await expect(projects).toBeFocused();
  await expect(projects.locator(':scope > [role="group"]')).toBeHidden();
  expect(await projects.locator(':scope > [role="group"]').evaluate(element => (element as HTMLElement).inert)).toBe(true);
  expect(await page.evaluate(() => window.dataEvents)).toEqual([
    { id: 'tree', type: 'change', detail: { value: 'drafts' } },
    { id: 'tree', type: 'expand', detail: { values: ['projects', 'drafts'] } },
  ]);
});

test('tree disabled nodes do not select; programmatic changes and keyed updates preserve live nodes', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  const assets = tree.getByRole('treeitem', { name: 'Assets', exact: true });
  const original = await assets.elementHandle();
  await assets.evaluate(element => element.addEventListener('click', () => element.setAttribute('data-listener', 'retained')));
  await tree.getByText('Locked', { exact: true }).click({ force: true });
  const locked = tree.getByRole('treeitem', { name: 'Locked', exact: true });
  await locked.locator(':scope > .row > .marker').click({ force: true });
  await locked.evaluate(element => {
    for (const key of ['Enter', ' ', 'ArrowRight']) element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
  await expect(locked).toHaveAttribute('aria-expanded', 'false');
  await expect(locked.locator(':scope > [role="group"]')).toBeHidden();
  expect(await locked.locator(':scope > [role="group"]').evaluate(element => (element as HTMLElement).inert)).toBe(true);
  await expect(assets).toHaveAttribute('aria-selected', 'true');
  await assets.focus();
  await tree.evaluate(element => {
    const tree = element as KomaTree;
    tree.items = [
      { value: 'projects', label: 'Projects updated', children: [
        { value: 'drafts', label: 'Drafts', children: [{ value: 'notes', label: 'Notes' }] },
        { value: 'assets', label: 'Assets updated' },
      ] },
      { value: 'new', label: 'New item' },
    ];
    tree.value = 'assets';
    tree.expanded = ['projects'];
    tree.setAttribute('value', 'new');
  });
  const updated = tree.getByRole('treeitem', { name: 'Assets updated', exact: true });
  await expect(updated).toBeFocused();
  expect(await updated.evaluate((node, saved) => node === saved, original)).toBe(true);
  await updated.locator('.label').click();
  await expect(updated).toHaveAttribute('data-listener', 'retained');
  await expect(updated).toHaveAttribute('aria-selected', 'true');
  expect(await tree.evaluate(element => (element as KomaTree).value)).toBe('assets');
  expect(await page.evaluate(() => window.dataEvents)).toEqual([]);
  await tree.evaluate(element => { (element as KomaTree).expanded = ['projects', 'drafts']; });
  const notes = tree.getByRole('treeitem', { name: 'Notes', exact: true });
  await notes.focus();
  await tree.evaluate(element => { (element as KomaTree).expanded = ['projects']; });
  await expect(tree.getByRole('treeitem', { name: 'Drafts', exact: true })).toBeFocused();
  await tree.evaluate(element => { (element as KomaTree).items = []; });
  await expect(tree.getByRole('tree')).toBeFocused();
  await expect(tree.getByRole('status')).toHaveText('No items.');
  await original?.dispose();
});

for (const width of [320, 842]) {
  test(`gallery tree folders toggle and retain readable short filenames at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const tree = page.locator('#component-tree koma-tree');
    const project = tree.getByRole('treeitem', { name: '项目文件', exact: true });
    const drafts = tree.getByRole('treeitem', { name: '草稿', exact: true });
    await drafts.locator(':scope > .row > .label').click();
    await expect(drafts).toHaveAttribute('aria-expanded', 'true');
    for (const name of ['灵感笔记', '界面速写']) {
      const label = tree.getByRole('treeitem', { name, exact: true }).locator(':scope > .row > .label');
      await expect(label).toBeVisible();
      expect(await label.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects().length;
      })).toBe(1);
    }
    await project.locator(':scope > .row > .label').click();
    await expect(project).toHaveAttribute('aria-expanded', 'false');
    await expect(drafts).toBeHidden();
    expect(await project.locator(':scope > [role="group"]').evaluate(element => (element as HTMLElement).inert)).toBe(true);
    await project.locator(':scope > .row > .marker').click();
    await expect(tree.getByRole('treeitem', { name: '灵感笔记', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('list keeps consumer children and listeners across slot, loading and empty changes', async ({ page }) => {
  await fixture(page);
  const list = page.locator('#list');
  const button = page.locator('#list-action');
  const original = await button.elementHandle();
  await expect(list.getByRole('list', { name: 'Reading list' })).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await list.evaluate(element => {
    const item = document.createElement('div');
    item.id = 'list-added';
    item.textContent = 'Added item';
    element.prepend(item);
    (element as KomaList).loading = true;
  });
  await expect(list.getByRole('status')).toHaveText('Loading…');
  await expect(list.getByRole('list')).toHaveAttribute('aria-busy', 'true');
  await button.click();
  await expect(page.locator('#list-result')).toHaveText('1');
  expect(await button.evaluate((node, saved) => node === saved, original)).toBe(true);
  await list.evaluate(element => { (element as KomaList).loading = false; for (const child of element.children) (child as HTMLElement).hidden = true; });
  await expect(list.getByRole('status')).toHaveText('No items.');
  await list.evaluate(element => { (element.querySelector('#list-first') as HTMLElement).hidden = false; });
  await button.click();
  await expect(page.locator('#list-result')).toHaveText('2');
  await expect(list.getByRole('status')).toHaveCount(0);
  await original?.dispose();
});

test('list wrappers preserve native controls, keyed slots and consumer attributes', async ({ page }) => {
  await fixture(page);
  const list = page.locator('#list');
  const listHandle = await list.elementHandle();
  await list.evaluate(element => {
    const button = document.createElement('button');
    button.id = 'direct-list-button';
    button.type = 'button';
    button.setAttribute('slot', '');
    button.textContent = 'Native list action';
    button.addEventListener('click', () => { button.dataset.activations = String(Number(button.dataset.activations || 0) + 1); });
    const link = document.createElement('a');
    link.id = 'direct-list-link';
    link.href = '#retained';
    link.textContent = 'Native list link';
    const item = document.createElement('li');
    item.id = 'native-list-item';
    item.textContent = 'Native list item';
    element.append(button, link, item);
  });
  const button = list.getByRole('button', { name: 'Native list action', exact: true });
  const link = list.getByRole('link', { name: 'Native list link', exact: true });
  await expect(button).toBeVisible();
  await expect(link).toHaveAttribute('href', '#retained');
  await expect(list.getByRole('listitem')).toHaveCount(5);
  const buttonHandle = await button.elementHandle();
  const wrapper = await button.evaluateHandle(element => element.assignedSlot!.parentElement!);
  await button.focus();
  await button.press('Enter');
  await expect(button).toHaveAttribute('data-activations', '1');
  expect(await button.getAttribute('role')).toBeNull();
  expect(await link.getAttribute('role')).toBeNull();
  expect(await list.locator('#native-list-item').getAttribute('role')).toBeNull();
  await list.evaluate(element => { (element as KomaList).loading = true; });
  expect(await button.evaluate((element, saved) => element.assignedSlot!.parentElement === saved, wrapper)).toBe(true);
  await expect(button).toBeFocused();
  await button.evaluate(element => element.remove());
  await expect.poll(() => buttonHandle!.evaluate(element => element.getAttribute('slot'))).toBe('');
  expect(await buttonHandle!.evaluate(element => element.getAttribute('role'))).toBeNull();
  await list.evaluate(element => element.remove());
  expect(await listHandle!.evaluate(element => element.querySelector('#direct-list-link')!.getAttribute('slot'))).toBeNull();
  expect(await listHandle!.evaluate(element => element.querySelector('#native-list-item')!.getAttribute('role'))).toBeNull();
  await listHandle!.evaluate(element => document.querySelector('main')!.append(element));
  await expect(link).toBeVisible();
  await buttonHandle!.evaluate((element, parent) => parent!.append(element), listHandle);
  await expect(button).toBeVisible();
  await button.click();
  await expect(button).toHaveAttribute('data-activations', '2');
  await wrapper.dispose();
  await buttonHandle?.dispose();
  await listHandle?.dispose();
});

test('list gives only actual focused controls an ink mark and keeps loading honest', async ({ page }) => {
  await fixture(page);
  const list = page.locator('#list');
  const passive = list.getByRole('listitem').nth(1);
  expect(await passive.evaluate(element => ({ cursor: getComputedStyle(element).cursor, tabIndex: element.getAttribute('tabindex') }))).toEqual({ cursor: 'auto', tabIndex: null });
  const focused = await list.evaluate(element => {
    element.style.setProperty('--koma-motion-rate', '.15');
    (element.querySelector('button') as HTMLButtonElement).focus();
    return { animations: element.shadowRoot!.getAnimations().length, marks: element.shadowRoot!.querySelectorAll('.item:focus-within').length };
  });
  expect(focused.animations).toBeGreaterThan(0);
  expect(focused.marks).toBe(1);
  await list.evaluate(element => { (element as KomaList).loading = true; });
  await expect(list.getByRole('status')).toHaveText('Loading…');
  expect(await list.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  expect(await list.locator('.status-mark').getAttribute('aria-hidden')).toBe('true');
  await list.evaluate(element => {
    element.setAttribute('motion', 'off');
    (element.querySelector('button') as HTMLButtonElement).blur();
    (element.querySelector('button') as HTMLButtonElement).focus();
  });
  expect(await list.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await list.evaluate(element => {
    element.setAttribute('motion', 'full');
    (element.querySelector('button') as HTMLButtonElement).blur();
    (element.querySelector('button') as HTMLButtonElement).focus();
  });
  expect(await list.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
});

test('tree glyphs do not pollute own-label names and quiet writes cancel branch motion', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  const projects = tree.getByRole('treeitem', { name: 'Projects', exact: true });
  const drafts = tree.getByRole('treeitem', { name: 'Drafts', exact: true });
  await expect(projects).toBeVisible();
  await expect(projects.locator(':scope > .row > .marker')).toHaveAttribute('aria-hidden', 'true');
  await expect(drafts.locator(':scope > .row > .marker')).toHaveAttribute('data-branch', 'true');
  await expect(tree.getByRole('treeitem', { name: 'Assets', exact: true }).locator(':scope > .row > .marker')).toHaveAttribute('data-branch', 'false');
  expect(await projects.getAttribute('aria-labelledby')).toBeNull();
  const marker = await drafts.locator(':scope > .row > .marker').elementHandle();
  const immediate = await tree.evaluate(element => {
    const tree = element as KomaTree;
    tree.style.setProperty('--koma-motion-rate', '.15');
    const drafts = tree.shadowRoot!.querySelector<HTMLElement>('[data-value="drafts"]')!;
    drafts.focus();
    drafts.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const group = drafts.querySelector<HTMLElement>(':scope > [role="group"]')!;
    return { expanded: drafts.getAttribute('aria-expanded'), hidden: group.hidden, inert: group.inert, animations: tree.shadowRoot!.getAnimations().length, events: window.dataEvents.slice() };
  });
  expect(immediate.expanded).toBe('true');
  expect(immediate.hidden).toBe(false);
  expect(immediate.inert).toBe(false);
  expect(immediate.animations).toBeGreaterThan(0);
  expect(immediate.events).toEqual([{ id: 'tree', type: 'expand', detail: { values: ['projects', 'drafts'] } }]);
  await tree.evaluate(element => { const tree = element as KomaTree; tree.items = tree.items.map(item => ({ ...item })); tree.value = 'notes'; tree.expanded = ['projects']; });
  expect(await tree.evaluate(element => element.shadowRoot!.getAnimations().length)).toBe(0);
  expect(await drafts.locator(':scope > .row > .marker').evaluate((element, saved) => element === saved, marker)).toBe(true);
  await expect(drafts.locator(':scope > [role="group"]')).toBeHidden();
  expect(await drafts.locator(':scope > [role="group"]').evaluate(element => (element as HTMLElement).inert)).toBe(true);
  expect(await page.evaluate(() => window.dataEvents.length)).toBe(1);
  await marker?.dispose();
});

test('tree motion policy changes, reduced motion and reconnect leave no orphan animation', async ({ page }) => {
  await fixture(page);
  const tree = page.locator('#tree');
  for (const mode of ['full', 'subtle', 'off']) {
    const state = await tree.evaluate((element, mode) => {
      const tree = element as KomaTree;
      tree.setAttribute('motion', mode);
      tree.style.setProperty('--koma-motion-rate', '.15');
      tree.expanded = ['projects'];
      const drafts = tree.shadowRoot!.querySelector<HTMLElement>('[data-value="drafts"]')!;
      drafts.focus();
      drafts.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const animations = tree.shadowRoot!.getAnimations().length;
      document.dispatchEvent(new CustomEvent('koma:motionchange'));
      return { animations, afterPolicy: tree.shadowRoot!.getAnimations().length, expanded: drafts.getAttribute('aria-expanded') };
    }, mode);
    expect(state.expanded).toBe('true');
    expect(state.afterPolicy).toBe(0);
    if (mode === 'off') expect(state.animations).toBe(0);
    else expect(state.animations).toBeGreaterThan(0);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await tree.evaluate(element => {
    const tree = element as KomaTree;
    tree.setAttribute('motion', 'full');
    tree.expanded = ['projects'];
    const drafts = tree.shadowRoot!.querySelector<HTMLElement>('[data-value="drafts"]')!;
    drafts.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    return { animations: tree.shadowRoot!.getAnimations().length, expanded: drafts.getAttribute('aria-expanded') };
  });
  expect(reduced).toEqual({ animations: 0, expanded: 'true' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const disconnected = await tree.evaluate(element => {
    const tree = element as KomaTree;
    tree.expanded = ['projects'];
    const drafts = tree.shadowRoot!.querySelector<HTMLElement>('[data-value="drafts"]')!;
    drafts.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const before = tree.shadowRoot!.getAnimations().length;
    const parent = tree.parentElement!;
    tree.remove();
    const after = tree.shadowRoot!.getAnimations().length;
    parent.append(tree);
    return { before, after, reconnected: tree.shadowRoot!.getAnimations().length, expanded: drafts.getAttribute('aria-expanded') };
  });
  expect(disconnected.before).toBeGreaterThan(0);
  expect(disconnected.after).toBe(0);
  expect(disconnected.reconnected).toBe(0);
  expect(disconnected.expanded).toBe('true');
});

test('table explicit data updates refresh row-dependent renderers and sortable header controls', async ({ page }) => {
  await fixture(page);
  const table = page.locator('#table');
  await table.evaluate(element => {
    const table = element as KomaTable;
    table.rows = table.rows.map(row => ({ ...row }));
    table.rows[0].name = 'Updated Alpha';
    table.rows = table.rows;
    table.columns = table.columns.map(column => ({ ...column, sortable: false }));
  });
  await expect(table.getByRole('button', { name: 'Inspect Updated Alpha' })).toBeVisible();
  await expect(table.getByRole('button', { name: 'Tasks', exact: true })).toHaveCount(0);
  await table.evaluate(element => {
    const table = element as KomaTable;
    table.columns = table.columns.map(column => ({ ...column, sortable: column.key === 'rank' }));
  });
  await table.getByRole('button', { name: 'Tasks', exact: true }).click();
  expect(await rowOrder(page)).toEqual(['Beta', 'Gamma', 'Updated Alpha']);
});
