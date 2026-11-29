import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

async function renderedExample(page: Page, id: string): Promise<string> {
  await page.waitForFunction(() => [...document.querySelectorAll('main *')]
    .filter(element => element.localName.startsWith('koma-'))
    .every(element => customElements.get(element.localName)));
  await page.evaluate(async () => {
    await document.fonts.ready;
    const ready = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => ready.resolve()));
    await ready.promise;
  });
  if (id === 'image') {
    const image = page.locator('koma-image');
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute('data-state', 'loaded');
  }
  return page.locator('main').ariaSnapshot();
}

for (const half of [0, 1]) {
  test(`standalone examples preserve installed-library output offline, half ${half + 1}`, async ({ page, browser, request, baseURL }) => {
    test.setTimeout(30_000);
    await page.goto('/');
    const documents = await page.evaluate(async () => {
      const [{ examples }, { createLibraryDocument, createLibrarySnippet }] = await Promise.all([
        import('/gallery/catalog.ts'), import('/gallery/code-documents.ts'),
      ]);
      return examples.map((example: { id: string; name: string; code: string }) => ({
        id: example.id,
        library: createLibraryDocument(example),
        snippet: createLibrarySnippet(example),
      }));
    });
    for (const document of documents) {
      expect(document.snippet).toContain(`@koma-ui/core/components/${document.id}`);
      expect(document.snippet).toContain('@koma-ui/core/tokens.css');
      expect(document.snippet).toContain(`<koma-${document.id}`);
      expect(document.snippet).not.toMatch(/<!doctype|<html\b/i);
    }
    expect(documents.map((document: { id: string }) => document.id).sort()).toEqual(
      (await page.locator('.component-card').evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.component))).sort(),
    );
    const context = await browser.newContext({ offline: true, reducedMotion: 'reduce', viewport: { width: 1000, height: 900 } });
    const standalone = await context.newPage();
    const installed = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1000, height: 900 } });
    const directory = await mkdtemp(join(tmpdir(), 'koma-source-'));
    const failures: string[] = [];
    const network: string[] = [];
    standalone.on('pageerror', error => failures.push(error.message));
    standalone.on('request', resource => { if (/^https?:/.test(resource.url())) network.push(resource.url()); });
    let library = '';
    await installed.route('**/installed-source-check.html', route => route.fulfill({ contentType: 'text/html', body: library }));
    try {
      for (const example of documents.filter((_document: unknown, index: number) => index % 2 === half)) {
        library = example.library;
        const response = await request.get(`/source-examples/${example.id}.html`);
        expect(response.ok(), example.id).toBe(true);
        const file = join(directory, `${example.id}.html`);
        await writeFile(file, await response.text());
        await installed.goto(new URL('/installed-source-check.html', baseURL).href);
        await standalone.goto(pathToFileURL(file).href);
        expect(await renderedExample(standalone, example.id), example.id).toBe(await renderedExample(installed, example.id));
        if (['space', 'flex', 'grid'].includes(example.id)) {
          const boxes = (target: Page) => target.locator(`koma-${example.id}`).evaluate(element => [...element.children].map(child => {
            const box = child.getBoundingClientRect();
            return [box.x, box.y, box.width, box.height].map(value => Math.round(value));
          }));
          expect(await boxes(standalone), example.id).toEqual(await boxes(installed));
        }
        if (example.id === 'slider') {
          const slider = standalone.getByRole('slider');
          await slider.focus();
          await slider.press('ArrowRight');
          await expect(slider).toHaveValue('61');
        } else if (example.id === 'tabs') {
          await standalone.getByRole('tab', { name: '草稿', exact: true }).click();
          await expect(standalone.getByRole('tabpanel', { name: '草稿', exact: true })).toBeVisible();
          await expect(standalone.getByText('好想法，值得动手试试。', { exact: true })).toBeVisible();
        } else if (example.id === 'form') {
          const field = standalone.getByRole('textbox', { name: '项目名称', exact: true });
          await field.fill('独立源码的真实表单');
          await standalone.getByRole('button', { name: '保存', exact: true }).click();
          expect(await standalone.locator('form').evaluate(form => new FormData(form as HTMLFormElement).get('project'))).toBe('独立源码的真实表单');
          await field.fill('');
          expect(await standalone.locator('form').evaluate(form => (form as HTMLFormElement).checkValidity())).toBe(false);
        } else if (example.id === 'table') {
          await expect(standalone.getByRole('cell', { name: '纸上计划', exact: true })).toBeVisible();
          await standalone.getByRole('button', { name: /项目/ }).click();
          await expect(standalone.getByRole('columnheader').first()).toHaveAttribute('aria-sort', 'ascending');
        } else if (example.id === 'tree') {
          const folder = standalone.getByRole('treeitem', { name: '草稿', exact: true });
          await standalone.getByText('草稿', { exact: true }).click();
          await expect(folder).toHaveAttribute('aria-expanded', 'false');
          await expect(standalone.getByRole('treeitem', { name: '灵感笔记', exact: true })).toBeHidden();
        } else if (example.id === 'date-picker' || example.id === 'time-picker') {
          const host = standalone.locator(`koma-${example.id}`);
          await host.locator('.picker-trigger').click();
          await expect(host.locator('.picker-panel')).toBeVisible();
          await standalone.keyboard.press('Escape');
          await expect(host.locator('.picker-panel')).toBeHidden();
        }
      }
      expect(failures).toEqual([]);
      expect(network).toEqual([]);
    } finally {
      await context.close();
      await installed.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
}

for (const width of [390, 1440]) {
  test(`code modes support keyboard selection and copy the selected form at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 960 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    const trigger = page.getByRole('button', { name: '查看 Input 的示例代码' });
    await trigger.click();
    const content = page.getByRole('textbox', { name: '可复制的组件示例代码' });
    const library = await content.inputValue();
    expect(library).toContain("import '@koma-ui/core/components/input';");
    expect(library).toContain("import '@koma-ui/core/tokens.css';");
    expect(library).not.toMatch(/<!doctype|<html\b/i);
    expect(library).not.toContain('addEventListener');
    await page.getByRole('button', { name: '复制代码' }).click();
    await expect(page.locator('#copy-status')).toContainText('已复制导入组件库代码');
    expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(library);
    const imports = page.getByRole('tab', { name: '导入组件库', exact: true });
    const source = page.getByRole('tab', { name: '完整源代码', exact: true });
    await imports.focus();
    await imports.press('End');
    await expect(source).toBeFocused();
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#copy-code')).toBeEnabled();
    const complete = await content.inputValue();
    expect(complete).toMatch(/<!doctype html>/i);
    expect(complete).not.toContain('./dist/index.js');
    await page.getByRole('button', { name: '复制代码' }).click();
    await expect(page.locator('#copy-status')).toContainText('已复制完整源代码');
    expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(complete);
    await source.press('Home');
    await expect(imports).toBeFocused();
    await expect(content).toHaveValue(library);
    await imports.press('ArrowLeft');
    await expect(source).toBeFocused();
    await expect(page.locator('#copy-code')).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('#code-dialog')).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('failed source loading cannot copy the import form and can be retried', async ({ page, context }) => {
  await context.grantPermissions([], { origin: 'http://127.0.0.1:4173' });
  await page.route('**/source-examples/input.html', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  await page.goto('/');
  await page.getByRole('button', { name: '查看 Input 的示例代码' }).click();
  await page.getByRole('tab', { name: '完整源代码', exact: true }).click();
  await expect(page.locator('#copy-status')).toContainText('加载失败');
  await expect(page.locator('#code-content')).toHaveValue('');
  await expect(page.locator('#copy-code')).toBeDisabled();
  await expect(page.locator('#code-retry')).toBeVisible();
  await page.unroute('**/source-examples/input.html');
  await page.locator('#code-retry').click();
  await expect(page.locator('#copy-code')).toBeEnabled();
  await expect(page.locator('#code-retry')).toBeHidden();
  await page.locator('#copy-code').click();
  await expect(page.locator('#copy-status')).toContainText('未能写入剪贴板');
  const source = page.locator('#code-content');
  await expect(source).toBeFocused();
  expect(await source.evaluate(element => {
    const textarea = element as HTMLTextAreaElement;
    return textarea.selectionStart === 0 && textarea.selectionEnd === textarea.value.length;
  })).toBe(true);
});

test('a resolved source response cannot overwrite a later mode or component', async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    const gate = window as Window & { sourceHeld?: boolean; releaseSource?: () => void };
    window.fetch = async (input, init) => {
      const response = await fetch(input, init);
      if (String(input).endsWith('/source-examples/input.html')) {
        const ready = Promise.withResolvers<void>();
        gate.sourceHeld = true;
        gate.releaseSource = ready.resolve;
        await ready.promise;
      }
      return response;
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: '查看 Input 的示例代码' }).click();
  await page.getByRole('tab', { name: '完整源代码', exact: true }).click();
  await page.waitForFunction(() => (window as Window & { sourceHeld?: boolean }).sourceHeld);
  await expect(page.locator('#copy-code')).toBeDisabled();
  await expect(page.locator('#code-content')).toHaveValue('');
  await page.getByRole('tab', { name: '导入组件库', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '查看 Button 的示例代码' }).click();
  const current = await page.locator('#code-content').inputValue();
  await page.evaluate(async () => {
    (window as Window & { releaseSource?: () => void }).releaseSource?.();
    const ready = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => ready.resolve()));
    await ready.promise;
  });
  await expect(page.locator('#code-title')).toHaveText('Button / 示例代码');
  await expect(page.locator('#code-content')).toHaveValue(current);
  await expect(page.getByRole('tab', { name: '导入组件库', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#copy-code')).toBeEnabled();
});
