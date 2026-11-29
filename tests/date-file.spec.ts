import { expect, test, type Page } from '@playwright/test';
import type { KomaDatePicker, KomaTimePicker, KomaUpload } from '../src/index.js';

declare global {
  interface Window { dateFileEvents: { id: string; type: string }[] }
}

async function fixture(page: Page): Promise<void> {
  await page.goto('/tests/date-file-fixture.html');
  await page.waitForFunction(() => customElements.get('koma-date-picker') && customElements.get('koma-time-picker') && customElements.get('koma-upload'));
}

const firstFile = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('real local content\n') };
const secondFile = { name: '<b>safe name<b>.txt', mimeType: 'text/plain', buffer: Buffer.from('second file content') };

async function multipart(page: Page): Promise<{ name: string; filename?: string; type?: string; text: string }[]> {
  return page.locator('#date-file-form').evaluate(async element => {
    // Encode and decode actual multipart bytes locally, without a pretend network request.
    const request = new Request(location.href, { method: 'POST', body: new FormData(element as HTMLFormElement) });
    const data = await request.formData();
    return Promise.all([...data].map(async ([name, value]) => typeof value === 'string'
      ? { name, text: value }
      : { name, filename: value.name, type: value.type, text: await value.text() }));
  });
}

test('date and time use native inputs with quiet writes, ISO values and reset defaults', async ({ page }) => {
  await fixture(page);
  const date = page.locator('#date');
  const time = page.locator('#time');
  await expect(date.locator('input[type=date]')).toHaveValue('2026-11-20');
  await expect(time.locator('input[type=time]')).toHaveValue('09:30');
  await expect(date.locator('input')).toHaveAccessibleName('计划日期');
  await expect(date.locator('input')).toHaveAccessibleDescription('浏览器本地化显示；提交 ISO 日期。');
  await expect(time.locator('input[type=time]')).toHaveAccessibleDescription('本地时间，每 15 分钟。');
  await date.evaluate(element => (element as KomaDatePicker).value = '2026-12-01');
  await time.evaluate(element => (element as KomaTimePicker).value = '10:45');
  expect(await multipart(page)).toEqual([{ name: 'date', text: '2026-12-01' }, { name: 'time', text: '10:45' }]);
  await expect(date).toHaveAttribute('value', '2026-11-20');
  await expect(time).toHaveAttribute('value', '09:30');
  expect(await page.evaluate(() => window.dateFileEvents)).toEqual([]);
  await page.locator('#reset').click();
  await expect(date.locator('input')).toHaveValue('2026-11-20');
  await expect(time.locator('input[type=time]')).toHaveValue('09:30');
  expect(await page.evaluate(() => window.dateFileEvents)).toEqual([]);
  await date.evaluate(element => (element as KomaDatePicker).value = 'not-a-date');
  expect(await date.evaluate(element => ({ value: (element as KomaDatePicker).value, missing: (element as KomaDatePicker).validity.valueMissing }))).toEqual({ value: '', missing: true });
  await time.evaluate(element => {
    element.setAttribute('step', '1');
    (element as KomaTimePicker).value = '12:34:56';
  });
  expect(await time.evaluate(element => (element as KomaTimePicker).value)).toBe('12:34:56');
});

test('native user changes forward once and native range and step validity are preserved', async ({ page }) => {
  await fixture(page);
  await page.locator('#date input').fill('2027-01-01');
  await page.locator('#time input[type=time]').fill('08:30');
  expect(await page.locator('#date').evaluate(element => (element as KomaDatePicker).validity.rangeOverflow)).toBe(true);
  expect(await page.locator('#time').evaluate(element => (element as KomaTimePicker).validity.rangeUnderflow)).toBe(true);
  const events = await page.evaluate(() => window.dateFileEvents);
  for (const id of ['date', 'time']) {
    expect(events.filter(event => event.id === id && event.type === 'input')).toHaveLength(1);
    expect(events.filter(event => event.id === id && event.type === 'change')).toHaveLength(1);
  }
  await page.locator('#time').evaluate(element => (element as KomaTimePicker).value = '09:31');
  expect(await page.locator('#time').evaluate(element => (element as KomaTimePicker).validity.stepMismatch)).toBe(true);
  await expect(page.locator('#date input')).toHaveValue('2027-01-01');
  await expect(page.locator('#time input[type=time]')).toHaveValue('09:31');
  await page.locator('#date').evaluate(element => element.setAttribute('error', '日期需重新确认。'));
  await expect(page.locator('#date input')).toHaveAccessibleDescription(/日期需重新确认/);
  expect(await page.locator('#date').evaluate(element => (element as KomaDatePicker).validity.customError)).toBe(true);
  await page.locator('#time').evaluate(element => element.setAttribute('readonly', ''));
  await expect(page.locator('#time input[type=time]')).toHaveAttribute('readonly', '');
  expect(await page.locator('#time').evaluate(element => (element as KomaTimePicker).checkValidity())).toBe(true);
});

test('unfinished native date segments retain badInput rather than being overwritten by sync', async ({ page }) => {
  await fixture(page);
  const input = page.locator('#date input');
  await input.focus();
  await input.press('ArrowLeft');
  await input.press('Delete');
  const state = await page.locator('#date').evaluate(element => {
    const control = element.shadowRoot!.querySelector('input')!;
    const picker = element as KomaDatePicker;
    return { nativeBadInput: control.validity.badInput, hostBadInput: picker.validity.badInput, nativeValue: control.value, value: picker.value };
  });
  expect(state).toEqual({ nativeBadInput: true, hostBadInput: true, nativeValue: '', value: '' });
  await page.locator('#date').evaluate(element => element.setAttribute('helper', '继续完成原生日期分段。'));
  expect(await page.locator('#date').evaluate(element => (element as KomaDatePicker).validity.badInput)).toBe(true);
});

test('selected files retain real bytes and repeated multipart names with safe filenames', async ({ page }) => {
  await fixture(page);
  const upload = page.locator('#upload');
  await expect(upload.locator('input')).toHaveAccessibleName('项目附件');
  await expect(upload.locator('input')).toHaveAccessibleDescription('仅本地选择；服务端仍需验证。');
  await expect(upload.locator('input')).toHaveAttribute('accept', '.txt,text/plain');
  expect(await upload.evaluate(element => (element as KomaUpload).validity.valueMissing)).toBe(true);
  await upload.locator('input').setInputFiles([firstFile, secondFile]);
  expect(await multipart(page)).toEqual([
    { name: 'date', text: '2026-11-20' },
    { name: 'time', text: '09:30' },
    { name: 'attachments', filename: firstFile.name, type: firstFile.mimeType, text: firstFile.buffer.toString() },
    { name: 'attachments', filename: secondFile.name, type: secondFile.mimeType, text: secondFile.buffer.toString() },
  ]);
  await expect(upload.locator('li')).toHaveCount(2);
  await expect(upload.locator('.file-name').nth(1)).toHaveText(secondFile.name);
  await expect(upload.locator('li b')).toHaveCount(0);
  await expect(upload.locator('.file-size').first()).toHaveText(`${firstFile.buffer.length} B`);
  expect(await upload.evaluate(element => {
    const files = (element as KomaUpload).files;
    return { names: files.map(file => file.name), actualFiles: files.every(file => file instanceof File), valid: (element as KomaUpload).checkValidity() };
  })).toEqual({ names: [firstFile.name, secondFile.name], actualFiles: true, valid: true });
  expect(await page.evaluate(() => window.dateFileEvents.filter(event => event.id === 'upload'))).toEqual([{ id: 'upload', type: 'input' }, { id: 'upload', type: 'change' }]);
  await page.locator('#submit').click();
  await expect(page.locator('#submissions')).toHaveText('1');
});

test('file remove and clear are real local edits, never outer-form submits', async ({ page }) => {
  await fixture(page);
  const upload = page.locator('#upload');
  await upload.locator('input').setInputFiles([firstFile, secondFile]);
  await upload.getByRole('button', { name: `移除 ${firstFile.name}`, exact: true }).click();
  expect((await multipart(page)).filter(entry => entry.name === 'attachments')).toEqual([
    { name: 'attachments', filename: secondFile.name, type: secondFile.mimeType, text: secondFile.buffer.toString() },
  ]);
  expect(await upload.locator('input').evaluate(element => Array.from((element as HTMLInputElement).files || []).map(file => file.name))).toEqual([secondFile.name]);
  await expect(upload.getByRole('button', { name: `移除 ${secondFile.name}`, exact: true })).toBeFocused();
  await upload.getByRole('button', { name: '清空文件', exact: true }).click();
  await expect(upload.locator('input')).toBeFocused();
  await expect(upload.locator('li')).toHaveCount(0);
  expect((await multipart(page)).filter(entry => entry.name === 'attachments')).toEqual([]);
  expect(await upload.evaluate(element => (element as KomaUpload).validity.valueMissing)).toBe(true);
  expect(await page.evaluate(() => window.dateFileEvents.filter(event => event.id === 'upload'))).toEqual([
    { id: 'upload', type: 'input' }, { id: 'upload', type: 'change' },
    { id: 'upload', type: 'input' }, { id: 'upload', type: 'change' },
    { id: 'upload', type: 'input' }, { id: 'upload', type: 'change' },
  ]);
  await expect(page.locator('#submissions')).toHaveText('0');
});

test('programmatic clear, snapshot mutation and form reset preserve secure file semantics', async ({ page }) => {
  await fixture(page);
  const upload = page.locator('#upload');
  await upload.locator('input').setInputFiles([firstFile, secondFile]);
  expect(await upload.evaluate(element => {
    const control = element as KomaUpload;
    const snapshot = control.files as File[];
    snapshot.pop();
    return control.files.length;
  })).toBe(2);
  await page.evaluate(() => window.dateFileEvents = []);
  await upload.evaluate(element => (element as KomaUpload).clear());
  expect(await upload.evaluate(element => (element as KomaUpload).files)).toEqual([]);
  await expect(upload.locator('input')).toHaveValue('');
  expect(await page.evaluate(() => window.dateFileEvents)).toEqual([]);
  await upload.locator('input').setInputFiles([firstFile]);
  await page.evaluate(() => window.dateFileEvents = []);
  await page.locator('#reset').click();
  await expect(upload.locator('li')).toHaveCount(0);
  await expect(upload.locator('input')).toHaveValue('');
  expect(await page.evaluate(() => window.dateFileEvents)).toEqual([]);
  expect((await multipart(page)).filter(entry => entry.name === 'attachments')).toEqual([]);
  await page.locator('#single input').setInputFiles(firstFile);
  expect(await page.locator('#single-form').evaluate(async element => {
    const file = new FormData(element as HTMLFormElement).get('single') as File;
    return { name: file.name, text: await file.text() };
  })).toEqual({ name: firstFile.name, text: firstFile.buffer.toString() });
});

test('disabled fieldsets omit actual files and constraints while restoring selection on enable', async ({ page }) => {
  await fixture(page);
  const form = page.locator('#disabled-form');
  for (const id of ['disabled-date', 'disabled-time', 'disabled-upload']) await expect(page.locator(`#${id}`).locator('input[type=date], input[type=time], input[type=file]')).toBeDisabled();
  expect(await form.evaluate(element => ({ valid: (element as HTMLFormElement).checkValidity(), entries: [...new FormData(element as HTMLFormElement)] }))).toEqual({ valid: true, entries: [] });
  await page.locator('#disabled-fields').evaluate(element => (element as HTMLFieldSetElement).disabled = false);
  await page.locator('#disabled-upload input').setInputFiles([firstFile, secondFile]);
  await page.locator('#disabled-fields').evaluate(element => (element as HTMLFieldSetElement).disabled = true);
  await expect(page.locator('#disabled-upload').getByRole('button', { name: '清空文件', exact: true })).toBeDisabled();
  expect(await form.evaluate(element => [...new FormData(element as HTMLFormElement)])).toEqual([]);
  expect(await form.evaluate(element => (element as HTMLFormElement).checkValidity())).toBe(true);
  await page.locator('#disabled-fields').evaluate(element => (element as HTMLFieldSetElement).disabled = false);
  expect(await form.evaluate(async element => Promise.all(new FormData(element as HTMLFormElement).getAll('disabled-files').map(async value => ({ name: (value as File).name, text: await (value as File).text() }))))).toEqual([
    { name: firstFile.name, text: firstFile.buffer.toString() }, { name: secondFile.name, text: secondFile.buffer.toString() },
  ]);
  await page.locator('#disabled-upload').evaluate(element => element.setAttribute('error', '请核对附件。'));
  await expect(page.locator('#disabled-upload input')).toHaveAccessibleDescription('请核对附件。');
  expect(await page.locator('#disabled-upload').evaluate(element => (element as KomaUpload).validity.customError)).toBe(true);
});

test('authored pocket keeps a real full-size file hit area and honest selection status', async ({ page }) => {
  await fixture(page);
  const upload = page.locator('#upload');
  await expect(upload.locator('.selection-status')).toHaveText('尚未选择文件');
  expect(await upload.evaluate(element => {
    const input = element.shadowRoot!.querySelector('input')!;
    const field = element.shadowRoot!.querySelector('.field')!;
    const controlBox = input.getBoundingClientRect();
    const fieldBox = field.getBoundingClientRect();
    return { type: input.type, coversField: controlBox.width >= fieldBox.width - 4 && controlBox.height >= fieldBox.height - 4, focusable: input.tabIndex >= 0 };
  })).toEqual({ type: 'file', coversField: true, focusable: true });
  await upload.locator('input').setInputFiles([firstFile, secondFile]);
  await expect(upload.locator('.selection-status')).toHaveText('已选择 2 个文件 · 仅保留在本地');
  await expect(upload.locator('.file-mark')).toHaveText(['01', '02']);
  await upload.evaluate(element => (element as KomaUpload).clear());
  await expect(upload.locator('.selection-status')).toHaveText('尚未选择文件');
});

test('temporal motion decorates commits only and quiet writes or live policy changes cancel it', async ({ page }) => {
  await fixture(page);
  expect(await page.locator('#date').evaluate(element => {
    const date = element as KomaDatePicker;
    const input = element.shadowRoot!.querySelector('input')!;
    const running = () => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const typed = running();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const committed = running() > 0;
    date.value = '2026-12-02';
    const quiet = running();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    element.setAttribute('motion', 'off');
    const off = running();
    element.removeAttribute('motion');
    element.setAttribute('readonly', '');
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { typed, committed, quiet, off, readonly: running(), value: date.value };
  })).toEqual({ typed: 0, committed: true, quiet: 0, off: 0, readonly: 0, value: '2026-12-02' });
});

test('rapid file edits cancel settling and remain quiet across reconnect', async ({ page }) => {
  await fixture(page);
  const upload = page.locator('#upload');
  await upload.locator('input').setInputFiles([firstFile, secondFile]);
  expect(await upload.evaluate(async element => {
    const input = element.shadowRoot!.querySelector('input')!;
    const running = () => element.shadowRoot!.getAnimations().filter(animation => animation.playState === 'running').length;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const settling = running() > 0;
    element.parentElement!.setAttribute('data-koma-motion', 'off');
    // Mutation observers apply ancestor policy changes at the next microtask checkpoint.
    await Promise.resolve();
    const policyStopped = running();
    element.parentElement!.removeAttribute('data-koma-motion');
    await Promise.resolve();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const parent = element.parentElement!;
    element.remove();
    const detached = running();
    parent.append(element);
    const reconnected = running();
    window.dateFileEvents = [];
    (element as KomaUpload).clear();
    return { settling, policyStopped, detached, reconnected, cleared: running(), files: (element as KomaUpload).files.length, events: window.dateFileEvents };
  })).toEqual({ settling: true, policyStopped: 0, detached: 0, reconnected: 0, cleared: 0, files: 0, events: [] });
  await expect(upload.locator('li')).toHaveCount(0);
  await expect(upload.locator('input')).toHaveValue('');
});
