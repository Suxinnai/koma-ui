import {
  type KomaButton,
  type KomaDialog,
  type KomaDrawer,
  type KomaCheckbox,
  type KomaMenuSelectDetail,
  type KomaInput,
  type KomaProgress,
  type KomaRadio,
  type KomaRating,
  type KomaSlider,
  type KomaSwitch,
  type KomaTabs,
  type KomaToast,
  getMotion,
  setMotion,
} from '../src/index.js';
import { examples, categoryLabels, type Category, type Example } from './catalog.js';
import { bindWorkbench } from './workbench.js';
import { initializeDataExamples } from './data-catalog.js';
import { createLibrarySnippet } from './code-documents.js';



function find<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Gallery element missing: ${selector}`);
  return element;
}

const grid = find<HTMLDivElement>('#gallery-component-grid');
const gestureHints: Record<string, string> = {
  button: '按住蓄力，松开落印。成功收尾可以单独试。',
  switch: '来回切换，看看胶冻如何拉伸和收住。',
  slider: '慢慢拖，再快速甩一下。速度决定尾迹。',
};

const categoryOrder = Object.keys(categoryLabels);
const orderedExamples = [...examples].sort((left, right) => categoryOrder.indexOf(left.category) - categoryOrder.indexOf(right.category));
let componentNumber = 0;

// These previews are authored static markup, never interpolated user input.
orderedExamples.forEach(example => {
  const card = document.createElement('article');
  const gestureHint = gestureHints[example.id];
  card.className = `component-card card-${example.id}${gestureHint ? ' motion-card' : ''}`;
  card.id = `component-${example.id}`;
  card.setAttribute('aria-labelledby', `title-${example.id}`);
  card.dataset.component = example.id;
  const header = document.createElement('div');
  header.className = 'card-heading';
  const number = document.createElement('span');
  number.className = 'card-number';
  number.textContent = String(++componentNumber).padStart(2, '0');
  const name = document.createElement('h3');
  name.id = `title-${example.id}`;
  name.textContent = example.name;
  const badge = document.createElement('span');
  badge.className = 'category-badge';
  badge.textContent = categoryLabels[example.category];
  header.append(number, name, badge);
  const preview = document.createElement('div');
  preview.className = 'card-preview';
  preview.innerHTML = example.preview;
  if (gestureHint) {
    const hint = document.createElement('p');
    hint.className = 'gesture-hint';
    hint.textContent = gestureHint;
    preview.append(hint);
  }
  const copy = document.createElement('div');
  copy.className = 'card-copy';
  const title = document.createElement('h4');
  title.textContent = example.title;
  const description = document.createElement('p');
  description.textContent = example.description;
  copy.append(title, description);
  const footer = document.createElement('div');
  footer.className = 'card-footer';
  const status = document.createElement('p');
  status.id = `status-${example.id}`;
  status.className = 'card-status';
  status.setAttribute('role', 'status');
  status.textContent = example.initial;
  const code = document.createElement('button');
  code.type = 'button';
  code.className = 'code-button';
  code.textContent = '〈/〉 代码';
  code.setAttribute('aria-label', `查看 ${example.name} 的示例代码`);
  code.addEventListener('click', () => openCode(example, code));
  const details = document.createElement('button');
  details.type = 'button';
  details.className = 'details-button';
  const detailsArrow = document.createElement('span');
  detailsArrow.setAttribute('aria-hidden', 'true');
  detailsArrow.textContent = ' ↗';
  details.append('状态与用法', detailsArrow);
  details.setAttribute('aria-label', `探索 ${example.name} 的状态与用法`);
  details.addEventListener('click', () => openDetails(example, details));
  footer.append(status, details, code);
  card.append(header, preview, copy, footer);
  grid.append(card);
});
initializeDataExamples(grid);

function status(id: string, message: string): void {
  find<HTMLElement>(`#status-${id}`).textContent = message;
}

document.addEventListener('select', event => {
  if (!(event instanceof CustomEvent) || !(event.target instanceof Element) || !event.target.matches('koma-menu')) return;
  const selection = event as CustomEvent<KomaMenuSelectDetail>;
  const value = selection.detail.value || selection.detail.item.textContent?.trim() || '未命名命令';
  const card = event.target.closest<HTMLElement>('[data-component]');
  if (card?.dataset.component) status(card.dataset.component, `select · ${value}；仅演示命令选择`);
});

document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target.closest('[data-tag-restore]') : null;
  target?.closest('.tag-demo')?.querySelectorAll('koma-tag').forEach(tag => tag.show());
});

document.addEventListener('click', event => {
  if (event.defaultPrevented) return;
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.study-action, [data-list-read]') : null;
  const study = button?.closest<HTMLElement>('.material-study');
  if (!button || !study) return;
  if (button.hasAttribute('data-icon-cycle')) {
    const icon = study.querySelector('koma-icon[data-study-icon]');
    const shapes = [{ name: 'calendar', label: '日历图标' }, { name: 'file', label: '文件图标' }, { name: 'check', label: '勾线图标' }];
    const next = shapes[(shapes.findIndex(shape => shape.name === icon?.getAttribute('name')) + 1) % shapes.length];
    icon?.setAttribute('name', next.name);
    icon?.setAttribute('label', next.label);
  } else if (button.hasAttribute('data-type-level')) {
    const heading = study.querySelector('[data-study-type]');
    if (!heading) return;
    const level = heading.getAttribute('level') === '3' ? '2' : '3';
    heading.setAttribute('level', level);
    const label = study.querySelector('[data-type-status]');
    if (label) label.textContent = `当前标签：<h${level}> · ${level === '2' ? '二级' : '三级'}标题`;
    button.textContent = level === '2' ? '切为三级标题（H3）' : '切为二级标题（H2）';
  } else if (button.hasAttribute('data-divider-orientation')) {
    const divider = study.querySelector('koma-divider');
    divider?.setAttribute('orientation', divider.getAttribute('orientation') === 'vertical' ? 'horizontal' : 'vertical');
  } else if (button.hasAttribute('data-layout-gap')) {
    const space = study.querySelector('koma-space[data-study-space]');
    space?.setAttribute('gap', space.getAttribute('gap') === 'sm' ? 'lg' : 'sm');
  } else if (button.hasAttribute('data-layout-direction')) {
    const flex = study.querySelector('koma-flex[data-study-flex]');
    if (!flex) return;
    const direction = flex.getAttribute('direction') === 'row' ? 'column' : 'row';
    flex.setAttribute('direction', direction);
    const label = study.querySelector('[data-layout-direction-status]');
    if (label) label.textContent = direction === 'row' ? '当前：横排（row）' : '当前：纵排（column）';
    button.textContent = direction === 'row' ? '切换为纵排' : '切换为横排';
  } else if (button.hasAttribute('data-layout-columns')) {
    const grid = study.querySelector('koma-grid[data-study-grid]');
    if (!grid) return;
    const columns = grid.getAttribute('columns') === '3' ? '2' : '3';
    grid.setAttribute('columns', columns);
    const label = study.querySelector('[data-layout-columns-status]');
    if (label) label.textContent = `当前设置：${columns} 列 · ${grid.children.length} 个项目`;
    button.textContent = `切换为 ${columns === '3' ? '2' : '3'} 列`;
  } else if (button.hasAttribute('data-image-state')) {
    const image = study.querySelector('koma-image[data-study-image]');
    const failed = 'data:image/png,not-an-image';
    image?.setAttribute('src', image.getAttribute('src') === failed ? image.getAttribute('data-example-src') || '' : failed);
  } else if (button.hasAttribute('data-loading-motion')) {
    const loading = study.querySelector('koma-loading');
    loading?.setAttribute('motion', loading.getAttribute('motion') === 'off' ? 'full' : 'off');
  } else if (button.hasAttribute('data-empty-visibility')) {
    const empty = study.querySelector<HTMLElement>('koma-empty');
    if (empty) empty.hidden = !empty.hidden;
  } else if (button.hasAttribute('data-list-loading')) {
    const list = study.querySelector('koma-list');
    if (list) list.loading = !list.loading;
  } else if (button.hasAttribute('data-list-read')) {
    const read = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(read));
    button.textContent = read ? '这行已在本页标记（点此撤销）' : '在本页标记这行已读';
  }
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.hasAttribute('data-form-study')) return;
  event.preventDefault();
  const output = form.querySelector('[data-form-study-output]');
  if (output) output.textContent = `本地读取：${JSON.stringify(Object.fromEntries(new FormData(form)))}`;
});
document.addEventListener('reset', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.hasAttribute('data-form-study')) return;
  setTimeout(() => {
    if (event.defaultPrevented || !form.isConnected) return;
    const output = form.querySelector('[data-form-study-output]');
    if (output) output.textContent = '已恢复默认值；没有发送或保存数据。';
  }, 0);
});

const toast = find<KomaToast>('#gallery-toast');
let launchCount = 0;
const launch = find<KomaButton>('#hero-launch');
launch.addEventListener('click', () => {
  launchCount += 1;
  find<HTMLElement>('#hero-status').textContent = `第 ${launchCount} 次回应，收到了。只在本页演示，不会发送任何数据。`;
  toast.show('落印动作已演示。切换和快拖也各有手感。', { variant: 'info', duration: 3500 });
});

const primary = find<KomaButton>('#demo-button');
let confirmed = 0;
primary.addEventListener('click', () => {
  confirmed += 1;
  status('button', `第 ${confirmed} 次落印 · 仅演示点击，不代表业务成功`);
});
find<KomaButton>('#demo-secondary').addEventListener('click', () => {
  status('button', '次按钮已点击 · 不执行确认操作');
});
const toggle = find<KomaSwitch>('#demo-switch');
toggle.addEventListener('change', () => status('switch', `change · 灵感提醒已${toggle.checked ? '开启' : '关闭'}`));
const checkbox = find<KomaCheckbox>('#demo-checkbox');
const extraCheckbox = find<KomaCheckbox>('#demo-checkbox-extra');
[checkbox, extraCheckbox].forEach((control) => control.addEventListener('change', () => {
  status('checkbox', `change · 已选择 ${Number(checkbox.checked) + Number(extraCheckbox.checked)} 项`);
}));
const slider = find<KomaSlider>('#demo-slider');
slider.addEventListener('input', () => status('slider', `input · 灵感浓度 ${slider.value}%`));
slider.addEventListener('change', () => status('slider', `change · 已选定 ${slider.value}%`));
const input = find<KomaInput>('#demo-input');
input.addEventListener('input', () => status('input', `input · 已输入 ${input.value.length} / 50 个字符`));
input.addEventListener('change', () => status('input', `change · 当前文本共 ${input.value.length} 个字符`));
const radio = find<KomaRadio>('#demo-radio');
radio.addEventListener('change', () => {
  const selected = Array.from(radio.querySelectorAll('option')).find((option) => option.value === radio.value);
  status('radio', `change · ${selected?.textContent || radio.value}`);
});
const rating = find<KomaRating>('#demo-rating');
rating.addEventListener('change', () => status('rating', rating.value === 0 ? 'change · 已清除评分' : `change · 当前评分 ${rating.value} / 5`));
const tabs = find<KomaTabs>('#demo-tabs');
tabs.addEventListener('change', () => {
  const panel = tabs.querySelectorAll('section')[tabs.selected];
  status('tabs', `change · ${panel?.getAttribute('label') || tabs.value}`);
});

const progress = find<KomaProgress>('#demo-progress');
const runProgress = find<KomaButton>('#run-progress');
let progressTimer: number | undefined;
function stopProgress(): void {
  window.clearInterval(progressTimer);
  progressTimer = undefined;
  runProgress.disabled = false;
}
runProgress.addEventListener('click', () => {
  if (progressTimer !== undefined) return;
  progress.reset();
  runProgress.disabled = true;
  status('progress', '本地计时演示 0% · 没有实际任务');
  progressTimer = window.setInterval(() => {
    progress.value = Math.min(100, progress.value + 10);
    if (progress.value === 100) {
      stopProgress();
      status('progress', 'complete · 演示结束 100% · 没有上传或下载');
    } else {
      status('progress', `本地计时演示 ${progress.value}% · 没有实际任务`);
    }
  }, 180);
});
progress.addEventListener('complete', () => status('progress', 'complete · 演示进度达到 100%'));
find<HTMLButtonElement>('#reset-progress').addEventListener('click', () => {
  stopProgress();
  progress.reset();
  status('progress', '已重置为 0% · 仅本地计时演示');
});
window.addEventListener('pagehide', stopProgress);
let toastCount = 0;
find<KomaButton>('#demo-toast-button').addEventListener('click', () => {
  toastCount += 1;
  toast.show(`第 ${toastCount} 条演示提示：你的操作，已收到。`, { variant: 'info', duration: 4000 });
  status('toast', `已调用 show() ${toastCount} 次 · 可点击消息的关闭按钮`);
});
const tooltipTrigger = find<HTMLButtonElement>('#tooltip-trigger');
tooltipTrigger.addEventListener('pointerenter', () => status('tooltip', '触发器已悬停 · 移开指针可收起'));
tooltipTrigger.addEventListener('focus', () => status('tooltip', '触发器已聚焦 · 按 Escape 收起提示'));
tooltipTrigger.addEventListener('click', () => status('tooltip', '触发器已轻触 · 提示支持 Escape 关闭'));
tooltipTrigger.addEventListener('pointerleave', () => {
  if (document.activeElement !== tooltipTrigger) status('tooltip', '指针已离开触发器');
});
tooltipTrigger.addEventListener('blur', () => status('tooltip', '焦点已离开触发器'));
tooltipTrigger.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') status('tooltip', 'Escape · 已请求收起提示');
});

let category: Category = 'all';
const search = find<HTMLInputElement>('#component-search');
const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-category]'));
function filterExamples(): void {
  const query = search.value.trim().toLocaleLowerCase('zh-CN');
  let count = 0;
  examples.forEach((example) => {
    const searchable = `${example.name} ${example.title} ${example.description} ${example.keywords}`.toLocaleLowerCase('zh-CN');
    const visible = (category === 'all' || example.category === category) && (!query || searchable.includes(query));
    find<HTMLElement>(`#component-${example.id}`).hidden = !visible;
    if (visible) count += 1;
  });
  find<HTMLElement>('#preview-controls').hidden = count === 0;
  filterButtons.forEach((button) => {
    const active = button.dataset.category === category;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  find<HTMLElement>('#result-status').textContent = count === examples.length ? `显示全部 ${examples.length} 个组件` : `找到 ${count} 个组件${query ? ` · “${search.value.trim()}”` : ''}`;
  find<HTMLElement>('#empty-state').hidden = count !== 0;
}
filterButtons.forEach((button) => button.addEventListener('click', () => {
  category = button.dataset.category as Category;
  filterExamples();
}));
search.addEventListener('input', filterExamples);
find<HTMLButtonElement>('#clear-search').addEventListener('click', () => {
  category = 'all';
  search.value = '';
  filterExamples();
  search.focus();
});
document.addEventListener('keydown', (event) => {
  const active = document.activeElement;
  const editing = active instanceof HTMLElement && (active.matches('input, textarea, select, [contenteditable="true"]') || active.tagName.startsWith('KOMA-'));
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !editing && !dialog.open && !detailDialog.open) {
    event.preventDefault();
    search.focus();
  }
});

const themeControl = find<HTMLSelectElement>('#theme');
const motionControl = find<HTMLSelectElement>('#motion');
const pageStatus = find<HTMLElement>('#page-status');
function readPreference(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storePreference(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* Controls still work when storage is unavailable. */ }
}
const savedTheme = readPreference('koma-gallery-theme');
const initialTheme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = initialTheme;
themeControl.value = initialTheme;
themeControl.addEventListener('change', () => {
  document.documentElement.dataset.theme = themeControl.value;
  storePreference('koma-gallery-theme', themeControl.value);
  pageStatus.textContent = `已切换到${themeControl.value === 'dark' ? '深色' : '浅色'}外观。`;
});
const savedMotion = readPreference('koma-gallery-motion');
if (savedMotion === 'full' || savedMotion === 'subtle' || savedMotion === 'off') setMotion(savedMotion);
motionControl.value = getMotion();
document.documentElement.dataset.motion = getMotion();
motionControl.addEventListener('change', () => {
  const level = motionControl.value;
  if (level !== 'full' && level !== 'subtle' && level !== 'off') return;
  setMotion(level);
  document.documentElement.dataset.motion = level;
  storePreference('koma-gallery-motion', level);
  pageStatus.textContent = `动效已设为${motionControl.selectedOptions[0]?.textContent}，始终尊重系统减少动态效果设置。`;
});

const studySpeed = find<HTMLSelectElement>('#study-speed');
studySpeed.addEventListener('change', () => {
  const slow = studySpeed.value === '0.35';
  for (const preview of [grid, toast, find<HTMLElement>('#detail-preview')]) preview.style.setProperty('--koma-motion-rate', slow ? '.35' : '1');
  find<HTMLElement>('#study-speed-note').textContent = slow ? '下一次操作以 0.35× 慢放，数值和表单仍立即生效。' : '展示区和状态预览可反复操作；慢放不影响组合工作台。';
});

const dialog = find<HTMLDialogElement>('#code-dialog');
const codeContent = find<HTMLTextAreaElement>('#code-content');
const codeDescription = find<HTMLElement>('#code-description');
const codePanel = find<HTMLElement>('#code-panel');
const codeModeTabs = find<HTMLElement>('#code-modes');
const codeModes = ['import', 'source'] as const;
type CodeMode = typeof codeModes[number];
const codeModeButtons = codeModes.map(mode => find<HTMLButtonElement>(`#code-mode-${mode}`));
const retryCode = find<HTMLButtonElement>('#code-retry');
const copyStatus = find<HTMLElement>('#copy-status');
const copyButton = find<HTMLButtonElement>('#copy-code');
let returnFocus: HTMLButtonElement | undefined;
let codeExample: Example | undefined;
let codeMode: CodeMode = 'import';
let codeReady = false;
let sourceRequest: AbortController | undefined;
let copyVersion = 0;

async function loadSourceCode(example: Example, request: AbortController, version: number): Promise<void> {
  try {
    const response = await fetch(new URL(`source-examples/${example.id}.html`, document.baseURI), { signal: request.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const source = await response.text();
    if (request.signal.aborted || version !== copyVersion || !dialog.open) return;
    codeContent.value = source;
    codeReady = true;
    copyButton.disabled = false;
    copyStatus.textContent = '完整源代码已就绪，可复制后保存为 .html 文件。';
  } catch (error) {
    if (request.signal.aborted || version !== copyVersion || !dialog.open) return;
    copyStatus.textContent = `完整源代码加载失败（${error instanceof Error ? error.message : '网络请求未完成'}），请重试。`;
    retryCode.hidden = false;
  } finally {
    if (sourceRequest === request) {
      sourceRequest = undefined;
      codePanel.setAttribute('aria-busy', 'false');
    }
  }
}

function selectCodeMode(mode: CodeMode): void {
  const example = codeExample;
  if (!example) return;
  const version = ++copyVersion;
  sourceRequest?.abort();
  sourceRequest = undefined;
  codeMode = mode;
  codeReady = false;
  codeContent.value = '';
  copyButton.disabled = true;
  retryCode.hidden = true;
  codePanel.setAttribute('aria-busy', 'false');
  codePanel.setAttribute('aria-labelledby', `code-mode-${mode}`);
  codeModeButtons.forEach((button, index) => {
    const selected = codeModes[index] === mode;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  if (mode === 'import') {
    codeDescription.textContent = '适用于 Vite 等支持 npm 包解析的项目。组件库当前尚未发布；现阶段需先构建本地包，再解析这些导入。';
    codeContent.value = createLibrarySnippet(example);
    codeReady = true;
    copyButton.disabled = false;
    copyStatus.textContent = '当前组件的导入代码已就绪。';
    return;
  }
  codeDescription.textContent = '包含真实组件实现、必要依赖、设计 tokens 和示例初始化；复制并保存为 .html 即可离线直接打开，业务链接请替换为自己的地址。';
  copyStatus.textContent = '正在加载完整源代码…';
  codePanel.setAttribute('aria-busy', 'true');
  sourceRequest = new AbortController();
  void loadSourceCode(example, sourceRequest, version);
}

codeModeButtons.forEach((button, index) => {
  button.addEventListener('click', () => {
    const mode = codeModes[index];
    if (mode && mode !== codeMode) selectCodeMode(mode);
  });
});
codeModeTabs.addEventListener('keydown', event => {
  const current = codeModeButtons.indexOf(event.target as HTMLButtonElement);
  if (current < 0) return;
  let next: number;
  if (event.key === 'ArrowRight') next = (current + 1) % codeModes.length;
  else if (event.key === 'ArrowLeft') next = (current - 1 + codeModes.length) % codeModes.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = codeModes.length - 1;
  else return;
  const mode = codeModes[next];
  if (!mode) return;
  event.preventDefault();
  if (mode !== codeMode) selectCodeMode(mode);
  codeModeButtons[next]?.focus();
});
retryCode.addEventListener('click', () => {
  if (codeMode === 'source') selectCodeMode('source');
});

function openCode(example: Example, trigger: HTMLButtonElement): void {
  returnFocus = trigger;
  codeExample = example;
  find<HTMLElement>('#code-title').textContent = `${example.name} / 示例代码`;
  selectCodeMode('import');
  dialog.showModal();
  find<HTMLButtonElement>('#close-code').focus();
}
find<HTMLButtonElement>('#close-code').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  copyVersion += 1;
  sourceRequest?.abort();
  sourceRequest = undefined;
  codeExample = undefined;
  codeReady = false;
  codeContent.value = '';
  copyButton.disabled = true;
  codePanel.setAttribute('aria-busy', 'false');
  returnFocus?.focus();
});
copyButton.addEventListener('click', async () => {
  if (!codeReady || !dialog.open || copyButton.disabled) return;
  const version = ++copyVersion;
  const source = codeContent.value;
  copyButton.disabled = true;
  copyStatus.textContent = '正在请求写入剪贴板…';
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(source);
    if (version !== copyVersion || !dialog.open) return;
    copyStatus.textContent = `已复制${codeMode === 'source' ? '完整源代码' : '导入组件库代码'}。`;
  } catch {
    if (version !== copyVersion || !dialog.open) return;
    copyStatus.textContent = '未能写入剪贴板。已选中代码，请按 Ctrl+C / ⌘C 手动复制。';
    codeContent.focus();
    codeContent.select();
  } finally {
    if (version === copyVersion && dialog.open) copyButton.disabled = !codeReady;
  }
});

const form = find<HTMLFormElement>('#preferences-form');
const formDataOutput = find<HTMLElement>('#form-data');
const formStatus = find<HTMLElement>('#form-status');
let submitCount = 0;
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const entries = Array.from(new FormData(form).entries(), ([name, value]) => [name, typeof value === 'string' ? value : value.name]);
  submitCount += 1;
  formDataOutput.textContent = JSON.stringify(entries, null, 2);
  formStatus.textContent = `第 ${submitCount} 次本地提交 · 读取 ${entries.length} 个键值对，未发送或保存。`;
});
form.addEventListener('invalid', () => {
  formStatus.textContent = '有字段未通过原生校验，请检查必填项和邮箱格式。';
}, true);
form.addEventListener('reset', () => {
  // Native reset restores each form-associated component after this event.
  formDataOutput.textContent = '// 已恢复初始偏好。\n// 再次提交后，这里会显示新的 FormData 键值对。';
  formStatus.textContent = '已恢复默认值，旧提交结果已清除。没有保存任何数据。';
});

const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-link'));
if ('IntersectionObserver' in window) {
  const visible = new Set<string>();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target.id);
      else visible.delete(entry.target.id);
    });
    const current = ['components', 'workbench', 'playground', 'start'].find((id) => visible.has(id));
    if (!current) return;
    navLinks.forEach((link) => {
      const active = link.hash === `#${current}`;
      link.classList.toggle('is-current', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-12% 0px -45% 0px', threshold: 0 });
  ['components', 'workbench', 'playground', 'start'].forEach((id) => observer.observe(find(`#${id}`)));
}

const detailDialog = find<HTMLDialogElement>('#component-details-dialog');
const detailTabs = find<HTMLElement>('#detail-states');
const detailPreview = find<HTMLElement>('#detail-preview');
let detailExample: Example | undefined;
let detailTrigger: HTMLButtonElement | undefined;
let pendingPreviewNavigation: { target: HTMLElement; hash: string } | undefined;

function selectDetailState(index: number, focus = false): void {
  const state = detailExample?.states[index];
  if (!state) return;
  detailTabs.querySelectorAll<HTMLButtonElement>('button').forEach((button, position) => {
    button.setAttribute('aria-selected', String(position === index));
    button.tabIndex = position === index ? 0 : -1;
    if (focus && position === index) button.focus();
  });
  // Authored component examples only; never user-provided HTML.
  detailPreview.innerHTML = state.html;
  initializeDataExamples(detailPreview);
  detailPreview.setAttribute('aria-labelledby', `detail-state-${index}`);
  find<HTMLElement>('#detail-note').textContent = state.note;
}

function openDetails(example: Example, trigger: HTMLButtonElement): void {
  detailExample = example;
  detailTrigger = trigger;
  pendingPreviewNavigation = undefined;
  find<HTMLElement>('#detail-title').textContent = example.name;
  find<HTMLElement>('#detail-description').textContent = example.description;
  find<HTMLElement>('#detail-tag').textContent = `<koma-${example.id}>`;
  detailTabs.replaceChildren();
  example.states.forEach((state, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = `detail-state-${index}`;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'detail-preview');
    button.textContent = state.name;
    button.addEventListener('click', () => selectDetailState(index));
    detailTabs.append(button);
  });
  const api = find<HTMLTableSectionElement>('#detail-api');
  api.replaceChildren();
  for (const [name, description] of example.api) {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = name;
    const cell = document.createElement('td');
    cell.textContent = description;
    row.append(heading, cell);
    api.append(row);
  }
  selectDetailState(0);
  detailDialog.showModal();
  find<HTMLButtonElement>('#close-details').focus();
}

detailTabs.addEventListener('keydown', event => {
  const buttons = Array.from(detailTabs.querySelectorAll<HTMLButtonElement>('button'));
  const current = buttons.indexOf(event.target as HTMLButtonElement);
  if (current < 0) return;
  let next: number;
  if (event.key === 'ArrowRight') next = (current + 1) % buttons.length;
  else if (event.key === 'ArrowLeft') next = (current - 1 + buttons.length) % buttons.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else return;
  event.preventDefault();
  selectDetailState(next, true);
});
find<HTMLButtonElement>('#close-details').addEventListener('click', () => detailDialog.close());
detailDialog.addEventListener('close', () => {
  if (detailDialog.open) return;
  const navigation = pendingPreviewNavigation;
  pendingPreviewNavigation = undefined;
  detailPreview.replaceChildren();
  if (!navigation?.target.isConnected) {
    detailTrigger?.focus();
    return;
  }
  if (location.hash !== navigation.hash) location.hash = navigation.hash;
  navigation.target.scrollIntoView({ block: 'start', behavior: 'instant' });
  const focus = navigation.target.querySelector<HTMLElement>('h1, h2, h3') || navigation.target;
  if (!focus.hasAttribute('tabindex')) {
    focus.tabIndex = -1;
    focus.addEventListener('blur', () => {
      if (focus.getAttribute('tabindex') === '-1') focus.removeAttribute('tabindex');
    }, { once: true });
  }
  focus.focus({ preventScroll: true });
});

document.addEventListener('click', event => {
  if (!(event instanceof MouseEvent) || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const path = event.composedPath();
  const anchor = path.find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
  if (!anchor?.hasAttribute('href') || anchor.hasAttribute('download') || (anchor.target && anchor.target.toLowerCase() !== '_self')) return;
  let destination: URL;
  try { destination = new URL(anchor.href, document.baseURI); } catch { return; }
  if (destination.origin !== location.origin || destination.pathname !== location.pathname || destination.search !== location.search || !destination.hash) return;
  let id: string;
  try { id = decodeURIComponent(destination.hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (!target) return;
  const card = target.closest<HTMLElement>('article[data-component]');
  if (card?.hidden) {
    category = 'all';
    search.value = '';
    filterExamples();
  }
  if (!detailDialog.open || !path.includes(detailDialog) || detailDialog.contains(target)) return;
  event.preventDefault();
  pendingPreviewNavigation = { target, hash: destination.hash };
  detailDialog.close();
});
detailDialog.addEventListener('click', event => {
  if (event.target !== detailDialog) return;
  const rect = detailDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) detailDialog.close();
});
find<HTMLButtonElement>('#detail-code').addEventListener('click', event => {
  if (detailExample) openCode(detailExample, event.currentTarget as HTMLButtonElement);
});

document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-badge-cycle], [data-alert-show], [data-stamp-done], [data-dialog-open], [data-dialog-close], [data-toast], [data-popover-message]') : null;
  if (!target) return;
  if (target.hasAttribute('data-badge-cycle')) {
    const badge = target.closest('.badge-demo')?.querySelector('[data-live-badge]');
    if (!badge) return;
    const completed = badge.getAttribute('variant') !== 'success';
    badge.setAttribute('variant', completed ? 'success' : 'accent');
    badge.textContent = completed ? '示例完成' : '制作中';
    status('badge', '仅切换本地标签样式，不代表真实任务状态');
  } else if (target.hasAttribute('data-alert-show')) target.closest('.alert-demo')?.querySelector('koma-alert')?.show();
  else if (target.hasAttribute('data-stamp-done')) {
    const button = target.closest('.stamp-study')?.querySelector('koma-button');
    button?.done();
    if (button?.id === 'demo-button') status('button', '已调用 done() · 仅演示完成收尾，没有发送请求');
  } else if (target.hasAttribute('data-dialog-open')) target.closest('.overlay-example')?.querySelector<KomaDialog | KomaDrawer>('koma-dialog, koma-drawer')?.showModal();
  else if (target.hasAttribute('data-dialog-close')) target.closest<KomaDialog | KomaDrawer>('koma-dialog, koma-drawer')?.close(target.getAttribute('data-dialog-close') || '');
  else if (target.hasAttribute('data-toast')) {
    const variant = target.dataset.toast;
    if (variant === 'info' || variant === 'success' || variant === 'error') toast.show('这是一条消息样式演示，不代表真实任务结果。', { variant });
  } else {
    toast.show(target.dataset.popoverMessage || '已选择本地示例操作');
    target.closest('koma-popover')?.hide();
  }
});

for (const id of ['select', 'textarea', 'number-input', 'accordion', 'pagination']) {
  const control = find<HTMLElement>(`#demo-${id}`);
  control.addEventListener('change', () => {
    if ('page' in control) status(id, `change · 当前第 ${String(control.page)} 页`);
    else if ('value' in control) status(id, `change · 当前值 ${Array.isArray(control.value) ? control.value.join('、') : String(control.value ?? '空')}`);
  });
}

for (const element of document.querySelectorAll<HTMLElement>('[data-component-count]')) element.textContent = String(examples.length);
find<HTMLElement>('#state-count').textContent = String(examples.reduce((sum, example) => sum + example.states.length, 0));
const groups = find<HTMLElement>('#sidebar-groups');
for (const [key, label] of Object.entries(categoryLabels)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sidebar-category';
  const name = document.createElement('span');
  name.textContent = label;
  const count = document.createElement('span');
  count.textContent = String(examples.filter(example => example.category === key).length);
  button.append(name, count);
  button.addEventListener('click', () => {
    category = key as Category;
    search.value = '';
    filterExamples();
    find<HTMLElement>('#components').scrollIntoView({ behavior: 'instant' });
  });
  groups.append(button);
}
filterExamples();

find<HTMLSelectElement>('#density').addEventListener('change', event => {
  const value = (event.target as HTMLSelectElement).value;
  document.documentElement.dataset.density = value;
  pageStatus.textContent = value === 'compact' ? '已切换紧凑密度。' : '已切换舒适密度。';
});
const accents = { lime: '#d5f36b', apricot: '#ffc092', sky: '#a9d5ff' };
document.querySelectorAll<HTMLButtonElement>('[data-accent]').forEach(button => button.addEventListener('click', () => {
  const key = button.dataset.accent as keyof typeof accents;
  document.documentElement.style.setProperty('--accent', accents[key]);
  document.querySelectorAll<HTMLButtonElement>('[data-accent]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  find<HTMLElement>('#token-accent').textContent = `--koma-accent: ${accents[key]};`;
}));

bindWorkbench();
