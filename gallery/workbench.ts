import type { KomaDialog, KomaSelect } from '../src/index.js';

interface Project { id: string; title: string; description: string; stage: string; frames: number; owner: string; progress: number }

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
  const filter = find<KomaSelect>('#project-filter');
  const dialog = find<KomaDialog>('#project-dialog');
  const form = find<HTMLFormElement>('#project-form');
  const notice = find<HTMLElement>('#workspace-status');
  let editingId: string | null = null;
  let nextId = 1;
  let focusAfterClose: HTMLElement | undefined;

  function renderProjects(): void {
    list.replaceChildren();
    const visible = projects.filter(project => filter.value === 'all' || project.stage === filter.value);
    for (const project of visible) {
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
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'small-text-button';
      edit.dataset.projectEdit = project.id;
      edit.textContent = '编辑 ↗';
      edit.setAttribute('aria-label', `编辑${project.title}`);
      footer.append(frames, edit);
      card.append(header, title, description, progress, footer);
      list.append(card);
    }
    find<HTMLElement>('#project-empty').hidden = visible.length !== 0;
    find<HTMLElement>('#project-count').textContent = `${visible.length} 个项目 · 仅当前页面`;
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

  find<HTMLElement>('#new-project').addEventListener('click', () => editProject(null));
  list.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-project-edit]') : null;
    if (button) editProject(button.dataset.projectEdit || null);
  });
  find<HTMLElement>('#cancel-project').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const existing = projects.find(project => project.id === editingId);
    const stage = String(data.get('stage'));
    const project: Project = {
      id: existing?.id || `local-${nextId++}`,
      title: String(data.get('title')),
      description: String(data.get('description')),
      stage,
      frames: Number(data.get('frames')),
      owner: existing?.owner || '你',
      progress: stage === 'done' ? 100 : existing?.progress === 100 ? 0 : existing?.progress || 0,
    };
    if (existing) projects[projects.indexOf(existing)] = project;
    else projects.unshift(project);
    filter.value = 'all';
    renderProjects();
    focusAfterClose = list.querySelector<HTMLButtonElement>(`[data-project-edit="${project.id}"]`) || undefined;
    dialog.close('saved');
    notice.textContent = `已${existing ? '更新' : '添加'}「${project.title}」。仅修改当前页面，刷新后恢复样例，不发送或保存到服务器。`;
  });
  dialog.addEventListener('close', () => {
    focusAfterClose?.focus();
    focusAfterClose = undefined;
  });
  filter.addEventListener('change', renderProjects);
  find<HTMLButtonElement>('#preview-skeleton').addEventListener('click', event => {
    const button = event.currentTarget as HTMLButtonElement;
    const showing = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(showing));
    button.textContent = showing ? '返回内容预览' : '查看骨架状态';
    list.hidden = showing;
    find<HTMLElement>('#project-skeleton').hidden = !showing;
    notice.textContent = showing ? '正在查看骨架样式，不代表正在请求数据。' : '已返回项目内容预览。';
  });
  renderProjects();
}
