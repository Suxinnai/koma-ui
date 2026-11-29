import type { KomaDialog, KomaDrawer, KomaInput, KomaPagination, KomaSelect, KomaTable, KomaToast, TableColumn } from '../src/index.js';

interface Project extends Record<string, unknown> { id: string; title: string; description: string; stage: string; frames: number; owner: string; progress: number }

function find<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Workbench element missing: ${selector}`);
  return element;
}

export function bindWorkbench(): void {
  const projects: Project[] = [
    { id: 'motion', title: '日常动作研究', description: '从抬手到回眸，寻找动作的呼吸感。', stage: 'active', frames: 24, owner: '林可', progress: 56 },
    { id: 'interface', title: 'KOMA 交互实验', description: '让状态变化被看见，而不是让动画抢戏。', stage: 'draft', frames: 12, owner: '陈夏', progress: 20 },
    { id: 'character', title: '角色表情小集', description: '收集那些值得被画下来的小小情绪。', stage: 'done', frames: 36, owner: '周也', progress: 100 },
  ];
  const stages: Record<string, { label: string; variant: string }> = {
    draft: { label: '构思中', variant: 'neutral' }, active: { label: '制作中', variant: 'accent' }, done: { label: '已交付', variant: 'success' },
  };
  const list = find<HTMLDivElement>('#project-list');
  const table = find<KomaTable<Project>>('#project-table');
  const filter = find<KomaSelect>('#project-filter');
  const query = find<KomaInput>('#project-query');
  const pagination = find<KomaPagination>('#project-pagination');
  const dialog = find<KomaDialog>('#project-dialog');
  const detail = find<KomaDrawer>('#project-detail');
  const form = find<HTMLFormElement>('#project-form');
  const notice = find<HTMLElement>('#workspace-status');
  const toast = find<KomaToast>('#gallery-toast');
  const viewButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-project-view]'));
  let view: 'cards' | 'table' = 'cards';
  let previewingSkeleton = false;
  let editingId: string | null = null;
  let detailId: string | null = null;
  let nextId = 1;
  let focusAfterClose: HTMLElement | undefined;

  function action(project: Project, kind: 'edit' | 'detail', text: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'small-text-button';
    if (kind === 'edit') button.dataset.projectEdit = project.id;
    else button.dataset.projectDetail = project.id;
    button.textContent = text;
    button.setAttribute('aria-label', `${kind === 'edit' ? '编辑' : '查看'}${project.title}${kind === 'detail' ? '的详情' : ''}`);
    return button;
  }

  const columns: TableColumn<Project>[] = [
    { key: 'title', label: '项目', sortable: true },
    { key: 'owner', label: '负责人' },
    { key: 'stage', label: '状态', render: value => stages[String(value)]?.label || String(value) },
    { key: 'frames', label: '关键帧', align: 'end', sortable: true },
    { key: 'id', label: '操作', render: (_value, project) => {
      const actions = document.createElement('span');
      actions.className = 'project-table-actions';
      actions.append(action(project, 'detail', '详情'), action(project, 'edit', '编辑'));
      return actions;
    } },
  ];
  table.columns = columns;

  function renderProjects(): void {
    const term = query.value.trim().toLocaleLowerCase('zh-CN');
    const visible = projects.filter(project => (filter.value === 'all' || project.stage === filter.value)
      && (!term || `${project.title} ${project.description} ${project.owner}`.toLocaleLowerCase('zh-CN').includes(term)));
    if (pagination.total !== visible.length) pagination.total = visible.length;
    const offset = (pagination.page - 1) * pagination.pageSize;
    const page = visible.slice(offset, offset + pagination.pageSize);
    table.rows = page;
    list.replaceChildren();
    for (const project of page) {
      const card = document.createElement('koma-card');
      card.dataset.projectId = project.id;
      const header = document.createElement('div');
      header.slot = 'header';
      header.className = 'project-card-header';
      const avatar = document.createElement('koma-avatar');
      avatar.setAttribute('name', project.owner);
      avatar.setAttribute('size', 'sm');
      const owner = document.createElement('span');
      owner.textContent = project.owner;
      const badge = document.createElement('koma-badge');
      badge.setAttribute('variant', stages[project.stage].variant);
      badge.setAttribute('dot', '');
      badge.textContent = stages[project.stage].label;
      header.append(avatar, owner, badge);
      const title = document.createElement('h3');
      title.className = 'project-title';
      title.textContent = project.title;
      const description = document.createElement('p');
      description.className = 'project-description';
      description.textContent = project.description;
      const progress = document.createElement('koma-progress');
      progress.setAttribute('label', '版面示例进度');
      progress.setAttribute('value', String(project.progress));
      const footer = document.createElement('div');
      footer.slot = 'footer';
      footer.className = 'project-card-footer';
      const frames = document.createElement('span');
      frames.textContent = `${project.frames} 个关键帧`;
      const actions = document.createElement('span');
      actions.className = 'project-table-actions';
      actions.append(action(project, 'detail', '详情'), action(project, 'edit', '编辑 ↗'));
      footer.append(frames, actions);
      card.append(header, title, description, progress, footer);
      list.append(card);
    }
    list.hidden = previewingSkeleton || view !== 'cards' || visible.length === 0;
    table.hidden = previewingSkeleton || view !== 'table' || visible.length === 0;
    find<HTMLElement>('#project-empty').hidden = previewingSkeleton || visible.length !== 0;
    find<HTMLElement>('#project-skeleton').hidden = !previewingSkeleton;
    pagination.hidden = previewingSkeleton || visible.length <= pagination.pageSize;
    find<HTMLElement>('#project-count').textContent = `${visible.length} 个项目 · 仅当前页面${term ? ' · 已按关键词过滤' : ''}`;
    viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.projectView === view)));
  }

  function editProject(id: string | null): void {
    editingId = id;
    const project = projects.find(item => item.id === id);
    HTMLFormElement.prototype.reset.call(form);
    form.querySelector('koma-input')!.value = project?.title || '';
    form.querySelector('koma-textarea')!.value = project?.description || '';
    form.querySelector('koma-select')!.value = project?.stage || 'draft';
    form.querySelector('koma-number-input')!.value = project?.frames || 12;
    dialog.setAttribute('heading', project ? '编辑这个本地项目' : '新建一个本地项目');
    dialog.showModal();
  }

  function showProject(id: string): void {
    const project = projects.find(item => item.id === id);
    if (!project) return;
    detailId = id;
    detail.setAttribute('heading', project.title);
    const content = find<HTMLElement>('#project-detail-content');
    const description = document.createElement('p');
    description.textContent = project.description || '尚未添加说明。';
    const fields = document.createElement('dl');
    for (const [label, value] of [['负责人', project.owner], ['状态', stages[project.stage].label], ['关键帧数量', String(project.frames)], ['数据范围', '仅当前页面；刷新恢复示例']]) {
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      fields.append(term, definition);
    }
    content.replaceChildren(description, fields);
    detail.showModal();
  }

  function handleProjectAction(event: Event): void {
    const button = event.composedPath().find((node): node is HTMLButtonElement => node instanceof HTMLButtonElement && (node.hasAttribute('data-project-edit') || node.hasAttribute('data-project-detail')));
    if (!button) return;
    if (button.dataset.projectEdit) editProject(button.dataset.projectEdit);
    else if (button.dataset.projectDetail) showProject(button.dataset.projectDetail);
  }

  find<HTMLElement>('#new-project').addEventListener('click', () => editProject(null));
  list.addEventListener('click', handleProjectAction);
  table.addEventListener('click', handleProjectAction);
  find<HTMLElement>('#cancel-project').addEventListener('click', () => dialog.close());
  find<HTMLElement>('#edit-detail-project').addEventListener('click', () => {
    const id = detailId;
    detail.close('edit');
    if (id) editProject(id);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const existing = projects.find(project => project.id === editingId);
    const requestedStage = String(data.get('stage'));
    const stage = stages[requestedStage] ? requestedStage : 'draft';
    const project: Project = {
      id: existing?.id || `local-${nextId++}`,
      title: String(data.get('title')).trim(),
      description: String(data.get('description')),
      stage,
      frames: Number(data.get('frames')),
      owner: existing?.owner || '你',
      progress: stage === 'done' ? 100 : existing?.progress === 100 ? 0 : existing?.progress || 0,
    };
    if (existing) projects[projects.indexOf(existing)] = project;
    else projects.unshift(project);
    filter.value = 'all';
    query.value = '';
    pagination.page = 1;
    previewingSkeleton = false;
    renderProjects();
    focusAfterClose = view === 'cards'
      ? list.querySelector<HTMLButtonElement>(`[data-project-edit="${project.id}"]`) || undefined
      : table.shadowRoot?.querySelector<HTMLButtonElement>(`[data-project-edit="${project.id}"]`) || undefined;
    dialog.close('saved');
    notice.textContent = `已${existing ? '更新' : '添加'}「${project.title}」。仅修改当前页面，刷新后恢复样例，不发送或保存到服务器。`;
    toast.show(`已${existing ? '更新' : '添加'}本页项目「${project.title}」。`, { variant: 'success', duration: 3500 });
  });
  dialog.addEventListener('close', () => {
    focusAfterClose?.focus();
    focusAfterClose = undefined;
  });
  const queryChanged = (): void => { pagination.page = 1; renderProjects(); };
  filter.addEventListener('change', queryChanged);
  query.addEventListener('input', queryChanged);
  pagination.addEventListener('change', renderProjects);
  viewButtons.forEach(button => button.addEventListener('click', () => {
    view = button.dataset.projectView === 'table' ? 'table' : 'cards';
    renderProjects();
  }));
  find<HTMLElement>('#clear-project-query').addEventListener('click', () => {
    filter.value = 'all';
    query.value = '';
    queryChanged();
    query.focus();
  });
  find<HTMLButtonElement>('#preview-skeleton').addEventListener('click', event => {
    const button = event.currentTarget as HTMLButtonElement;
    previewingSkeleton = !previewingSkeleton;
    button.setAttribute('aria-pressed', String(previewingSkeleton));
    button.textContent = previewingSkeleton ? '返回内容预览' : '查看骨架状态';
    renderProjects();
    notice.textContent = previewingSkeleton ? '正在查看骨架样式，不代表正在请求数据。' : '已返回项目内容预览。';
  });
  renderProjects();
}
