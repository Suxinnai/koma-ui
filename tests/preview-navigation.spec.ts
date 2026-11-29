import { expect, test } from '@playwright/test';

for (const component of ['Menu', 'Dropdown']) {
  test(`${component} state links open the matching standalone workbench`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    await page.getByRole('searchbox', { name: '搜索组件名称或用途' }).fill(component.toLowerCase());
    await page.getByRole('button', { name: `探索 ${component} 的状态与用法`, exact: true }).click();
    const details = page.locator('#component-details-dialog');
    if (component === 'Dropdown') await details.locator('koma-dropdown button[slot="trigger"]').click();
    await details.getByRole('menuitem', { name: /前往项目工作台/ }).click();
    await expect(page).toHaveURL(new RegExp(`/examples\\.html\\?view=workspace&from=${component.toLowerCase()}$`));
    await expect(page.getByRole('heading', { name: '项目工作台', level: 1, exact: true })).toBeVisible();
    await page.getByRole('link', { name: `返回 ${component} 示例 ↗`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#component-${component.toLowerCase()}$`));
    await expect(page.locator(`#component-${component.toLowerCase()}`)).toBeInViewport();
  });
}

test('Link state navigation reaches project content and consumer cancellation remains authoritative', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '探索 Link 的状态与用法', exact: true }).click();
  const details = page.locator('#component-details-dialog');
  const before = page.url();
  await details.locator('koma-link[href*="view=workspace"]').evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }));
  await details.getByRole('link', { name: /前往项目工作台/ }).click();
  await expect(details).toBeVisible();
  await expect(page).toHaveURL(before);
  await details.getByRole('link', { name: /^阅读项目说明：/ }).click();
  await expect(page).toHaveURL(/\/examples\.html\?view=project&from=link$/);
  await expect(page.getByRole('heading', { name: '分镜练习', level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '练习步骤', level: 2 })).toBeVisible();
});

test('new-window Link examples open the correct sibling page and protect their native browsing context', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '探索 Link 的状态与用法', exact: true }).click();
  const details = page.locator('#component-details-dialog');
  await details.getByRole('tab', { name: '新窗口保护', exact: true }).click();
  const popupPromise = page.waitForEvent('popup');
  await details.getByRole('link', { name: /在新窗口阅读链接说明/ }).click();
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded');
  expect(new URL(popup.url()).pathname).toBe(new URL('./examples.html', page.url()).pathname);
  expect(new URL(popup.url()).searchParams.get('view')).toBe('link-notes');
  await expect(popup.getByRole('heading', { name: '链接使用说明', level: 1, exact: true })).toBeVisible();
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  await popup.close();
  await expect(details).toBeVisible();
});

for (const destination of [
  { component: 'Icon', id: 'icon', label: '阅读这条说明', view: 'icon-notes', title: '图标与文字的配合' },
  { component: 'Space', id: 'space', label: '查看项目', view: 'project', title: '分镜练习' },
  { component: 'Breadcrumb', id: 'breadcrumb', label: '工作台', view: 'workspace', title: '项目工作台' },
  { component: 'Breadcrumb', id: 'breadcrumb', label: '项目', view: 'projects', title: '项目' },
  { component: 'Link', id: 'link', label: '阅读链接使用说明 ↗', view: 'link-notes', title: '链接使用说明' },
  { component: 'Menu', id: 'menu', label: '前往项目工作台 ↗', view: 'workspace', title: '项目工作台' },
  { component: 'Dropdown', id: 'dropdown', label: '前往项目工作台 ↗', view: 'workspace', title: '项目工作台' },
]) {
  test(`${destination.component} preview opens ${destination.view} with matching content and a working return link`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const card = page.locator(`#component-${destination.id}`);
    if (destination.id === 'dropdown') await card.locator('button[slot="trigger"]').click();
    await card.getByRole(destination.id === 'menu' || destination.id === 'dropdown' ? 'menuitem' : 'link', { name: destination.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/examples\\.html\\?view=${destination.view}&from=${destination.id}$`));
    await expect(page.getByRole('heading', { name: destination.title, level: 1, exact: true })).toBeVisible();
    await page.getByRole('link', { name: `返回 ${destination.component} 示例 ↗`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#component-${destination.id}$`));
    await expect(card).toBeInViewport();
  });
}

test('standalone project breadcrumbs follow real hierarchy and preserve browser history', async ({ page }) => {
  await page.goto('/examples.html?view=project&from=breadcrumb');
  const breadcrumb = page.locator('#example-breadcrumb');
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('分镜练习');
  await breadcrumb.getByRole('link', { name: '项目', exact: true }).click();
  await expect(page.getByRole('heading', { name: '项目', level: 1, exact: true })).toBeVisible();
  await page.getByRole('link', { name: '查看分镜练习', exact: true }).click();
  await expect(page.getByRole('heading', { name: '分镜练习', level: 1, exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/view=projects&from=breadcrumb$/);
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('项目');
  await breadcrumb.getByRole('link', { name: '工作台', exact: true }).click();
  await expect(page.getByRole('heading', { name: '项目工作台', level: 1, exact: true })).toBeVisible();
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('工作台');
});

test('List links reveal a filtered component target rather than navigating to hidden content', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  await page.getByRole('button', { name: '数据展示', exact: true }).click();
  await page.getByRole('searchbox', { name: '搜索组件名称或用途' }).fill('list');
  await expect(page.locator('#component-table')).toBeHidden();
  await page.locator('#component-list').getByRole('link', { name: /查看表格示例/ }).click();
  await expect(page.locator('#component-table')).toBeVisible();
  await expect(page.locator('#component-table')).toBeInViewport();
  await expect(page).toHaveURL(/#component-table$/);
  await page.getByRole('button', { name: '数据展示', exact: true }).click();
  await page.getByRole('searchbox', { name: '搜索组件名称或用途' }).fill('list');
  await page.getByRole('button', { name: '探索 List 的状态与用法', exact: true }).click();
  await page.locator('#component-details-dialog').getByRole('link', { name: /浏览文件树/ }).click();
  await expect(page.locator('#component-details-dialog')).toBeHidden();
  await expect(page.locator('#component-tree')).toBeVisible();
  await expect(page.locator('#title-tree')).toBeFocused();
  await expect(page).toHaveURL(/#component-tree$/);
});

test('authored gallery anchor destinations remain reachable in each category', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('选择动效强度').selectOption('off');
  for (const category of ['foundation', 'layout', 'navigation', 'input', 'display', 'feedback', 'overlay']) {
    await page.locator(`[data-category="${category}"]`).click();
    const issues = await page.evaluate(() => {
      const issues: string[] = [];
      for (const card of document.querySelectorAll<HTMLElement>('article[data-component]:not([hidden])')) {
        for (const link of card.querySelectorAll<HTMLElement>('.card-preview a[href], .card-preview koma-link[href]')) {
          const href = link.getAttribute('href') || '';
          if (!href.startsWith('#')) continue;
          const target = document.getElementById(decodeURIComponent(href.slice(1)));
          if (!target) { issues.push(`${card.dataset.component}: missing ${href}`); continue; }
          const hidden = target.closest('[hidden]');
          const targetCard = target.closest<HTMLElement>('article[data-component]');
          if (hidden && !(hidden === targetCard && targetCard?.hidden)) issues.push(`${card.dataset.component}: hidden ${href}`);
          else if (!hidden && !target.getClientRects().length) issues.push(`${card.dataset.component}: not rendered ${href}`);
        }
      }
      return issues;
    });
    expect(issues, category).toEqual([]);
  }
});

for (const width of [320, 390, 842, 1440]) {
  test(`gallery heading and layout studies expose real semantic and geometric changes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const typography = page.locator('#component-typography');
    const title = '把小小的灵感，整理成章';
    await expect(typography.getByRole('heading', { name: title, level: 3, exact: true })).toBeVisible();
    await typography.getByRole('button', { name: '切为二级标题（H2）', exact: true }).click();
    await expect(typography.getByRole('heading', { name: title, level: 2, exact: true })).toBeVisible();
    await expect(typography.locator('[data-type-status]')).toContainText('<h2>');
    await typography.getByRole('button', { name: '切为三级标题（H3）', exact: true }).click();
    await expect(typography.getByRole('heading', { name: title, level: 3, exact: true })).toBeVisible();
    const flex = page.locator('#component-flex');
    const row = await flex.locator('[data-study-flex] > .layout-tile').evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(Math.max(...row) - Math.min(...row)).toBeLessThan(1);
    await flex.getByRole('button', { name: '切换为纵排', exact: true }).click();
    const column = await flex.locator('[data-study-flex] > .layout-tile').evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(column[1]).toBeGreaterThan(column[0]!);
    expect(column[2]).toBeGreaterThan(column[1]!);
    await flex.getByRole('button', { name: '切换为横排', exact: true }).click();
    const grid = page.locator('#component-grid');
    const rows = (): Promise<number[]> => grid.locator('[data-study-grid] > .layout-tile').evaluateAll(items => {
      const rows = new Map<number, number>();
      for (const item of items) {
        const top = Math.round(item.getBoundingClientRect().top);
        rows.set(top, (rows.get(top) || 0) + 1);
      }
      return [...rows.values()];
    });
    expect(await rows()).toEqual([3, 3]);
    await grid.getByRole('button', { name: '切换为 2 列', exact: true }).click();
    expect(await rows()).toEqual([2, 2, 2]);
    await expect(grid.locator('[data-layout-columns-status]')).toHaveText('当前设置：2 列 · 6 个项目');
    await grid.getByRole('button', { name: '切换为 3 列', exact: true }).click();
    expect(await rows()).toEqual([3, 3]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const width of [390, 1100, 1440]) {
  test(`catalog groups components by the visible category order at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    const categoryOrder = await page.locator('.category-filter [data-category]:not([data-category="all"])').allTextContents();
    const categoryNames = categoryOrder.map(label => label.trim());
    expect(categoryNames).toEqual(['通用基础', '布局容器', '导航', '数据输入', '数据展示', '状态反馈', '浮层交互']);
    expect(await page.locator('#sidebar-groups .sidebar-category > span:first-child').allTextContents()).toEqual(categoryNames);
    const placements = await page.locator('article[data-component]').evaluateAll(elements => Object.fromEntries(elements.map(element => [(element as HTMLElement).dataset.component!, element.querySelector('.category-badge')!.textContent!.trim()])));
    expect(placements).toMatchObject({
      button: '通用基础', icon: '通用基础', typography: '通用基础',
      divider: '布局容器', space: '布局容器', flex: '布局容器', grid: '布局容器',
      link: '导航', tabs: '导航',
      'date-picker': '数据输入', 'time-picker': '数据输入', upload: '数据输入',
      form: '数据输入', 'form-item': '数据输入', label: '数据输入', switch: '数据输入', slider: '数据输入',
      table: '数据展示', tree: '数据展示', accordion: '数据展示',
      empty: '状态反馈', skeleton: '状态反馈', toast: '状态反馈',
      tooltip: '浮层交互', dialog: '浮层交互',
    });
    const cards = await page.locator('#gallery-component-grid > article').evaluateAll(elements => elements.map(element => ({
      id: (element as HTMLElement).dataset.component,
      category: element.querySelector('.category-badge')!.textContent!.trim(),
      number: element.querySelector('.card-number')!.textContent,
    })));
    expect(cards).toHaveLength(48);
    expect(new Set(cards.map(card => card.id)).size).toBe(cards.length);
    const groups = cards.filter((card, index) => index === 0 || card.category !== cards[index - 1].category).map(card => card.category);
    expect(groups).toEqual(categoryNames);
    expect(cards.map(card => card.number)).toEqual(cards.map((_card, index) => String(index + 1).padStart(2, '0')));
    expect(cards.filter(card => card.category === '通用基础').map(card => card.id)).toEqual(['button', 'icon', 'typography']);
    expect(cards.filter(card => card.category === '导航').map(card => card.id)).toEqual(['tabs', 'breadcrumb', 'pagination', 'link', 'menu', 'dropdown']);
    const visibleCards = page.locator('#gallery-component-grid > article:not([hidden])');
    for (const [index, name] of categoryNames.entries()) {
      await page.locator('.category-filter [data-category]:not([data-category="all"])').nth(index).click();
      const expected = cards.filter(card => card.category === name).map(card => card.id);
      expect(await visibleCards.evaluateAll(elements => elements.map(element => (element as HTMLElement).dataset.component))).toEqual(expected);
      if (width > 720) {
        const positions = await visibleCards.evaluateAll(elements => elements.slice(0, 2).map(element => {
          const { top, left, width } = element.getBoundingClientRect();
          return { top, left, width };
        }));
        expect(Math.abs(positions[1].top - positions[0].top)).toBeLessThan(1);
        expect(positions[1].left).toBeGreaterThan(positions[0].left);
        expect(Math.abs(positions[1].width - positions[0].width)).toBeLessThan(1);
        await page.locator('#sidebar-groups .sidebar-category').nth(index).click();
        expect(await visibleCards.evaluateAll(elements => elements.map(element => (element as HTMLElement).dataset.component))).toEqual(expected);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.locator('[data-category="all"]').click();
    expect(await visibleCards.evaluateAll(elements => elements.map(element => (element as HTMLElement).dataset.component))).toEqual(cards.map(card => card.id));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const width of [390, 1440]) {
  test(`gallery settings open themed menus and retain native keyboard selection at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    await page.getByLabel('选择动效强度').selectOption('off');
    await page.getByLabel('选择外观').selectOption('light');
    for (const setting of [
      { label: '选择外观', key: 'End', value: 'dark', attribute: 'data-theme' },
      { label: '选择动效强度', key: 'Home', value: 'full', attribute: 'data-motion' },
      { label: '选择预览密度', key: 'End', value: 'compact', attribute: 'data-density' },
      { label: '选择动效演示速度', key: 'End', value: '0.35', attribute: '' },
    ]) {
      const control = page.getByRole('combobox', { name: setting.label, exact: true });
      await control.click();
      await expect(control.locator('option').first()).toBeVisible();
      const bounds = await control.locator('option').evaluateAll(options => options.map(option => {
        const { left, right, top, bottom, height } = option.getBoundingClientRect();
        return { left, right, top, bottom, height };
      }));
      for (const option of bounds) {
        expect(option.height).toBeGreaterThanOrEqual(44);
        expect(option.left).toBeGreaterThanOrEqual(0);
        expect(option.right).toBeLessThanOrEqual(width);
        expect(option.top).toBeGreaterThanOrEqual(0);
        expect(option.bottom).toBeLessThanOrEqual(960);
      }
      await page.keyboard.press(setting.key);
      await page.keyboard.press('Enter');
      await expect(control).toHaveValue(setting.value);
      await expect(control).toBeFocused();
      if (setting.attribute) await expect(page.locator('html')).toHaveAttribute(setting.attribute, setting.value);
      else await expect(page.locator('#study-speed-note')).toContainText('0.35×');
    }
    expect(await page.evaluate(() => localStorage.getItem('koma-gallery-theme'))).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('koma-gallery-motion'))).toBe('full');
    const theme = page.getByRole('combobox', { name: '选择外观', exact: true });
    await theme.click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    await expect(theme).toHaveValue('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(theme).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    test(`@visual gallery appearance menu ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 960 });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme as 'light' | 'dark' });
      await page.goto('/');
      await page.getByLabel('选择动效强度').selectOption('off');
      await page.getByLabel('选择外观').selectOption(theme);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.topbar')).toHaveScreenshot(`gallery-toolbar-${theme}-${width}.png`);
      const control = page.getByRole('combobox', { name: '选择外观', exact: true });
      await control.click();
      await expect(control.locator('option').first()).toBeVisible();
      const contrast = await control.evaluate(element => {
        const style = getComputedStyle(element.querySelector('option:checked')!);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d')!;
        const luminance = (color: string): number => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(channel => {
            const value = channel / 255;
            return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
          }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
        };
        const ink = luminance(style.color);
        const paper = luminance(style.backgroundColor);
        return (Math.max(ink, paper) + .05) / (Math.min(ink, paper) + .05);
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page).toHaveScreenshot(`gallery-appearance-${theme}-${width}.png`);
    });
  }
}
