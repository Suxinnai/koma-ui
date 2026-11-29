import type { Example } from './catalog.js';
import { exampleHref, type ExampleSource } from './example-pages.js';

const menuItems = (source: Extract<ExampleSource, 'menu' | 'dropdown'>): string => `<button type="button" data-value="edit">编辑草稿</button><a href="${exampleHref('workspace', source)}" data-value="notes">前往项目工作台 ↗</a><hr><button type="button" data-value="archive" disabled>归档（暂不可用）</button><button type="button" value="copy">选择本地内容</button>`;

export const menuExamples: Example[] = [
  {
    id: 'menu', name: 'Menu', title: '一组操作，原生内容', category: 'navigation',
    description: '常驻的操作菜单；保留真实按钮与链接，不负责弹出或伪造导航。方向键移动，Enter / 空格执行，禁用项自动跳过。',
    preview: `<koma-menu label="草稿操作">${menuItems('menu')}</koma-menu>`,
    initial: 'Menu 是常驻列表；需要菜单按钮时使用 Dropdown。',
    keywords: 'menu 菜单 原生 按钮 链接 separator roving tabindex 键盘 导航',
    code: `<koma-menu id="actions" label="草稿操作">
  <button type="button" data-value="edit">编辑草稿</button>
  <a href="${exampleHref('workspace', 'menu')}" data-value="notes">前往项目工作台</a>
  <hr>
  <button type="button" value="archive" disabled>归档</button>
</koma-menu>`,
    states: [
      { name: '原生按钮与链接', html: `<koma-menu label="可执行操作">${menuItems('menu')}</koma-menu>`, note: '真实子元素保持不变：原有监听器、href、原生按钮类型与默认动作继续工作；select 每次原生点击仅发出一次。链接打开独立工作台。' },
      { name: '紧凑', html: `<koma-menu label="紧凑操作" size="sm"><button type="button" data-value="rename">重命名</button><button type="button" data-value="copy">复制</button><hr><a href="${exampleHref('projects', 'menu')}">浏览项目目录</a></koma-menu>`, note: 'Home / End 到两端；上下方向键循环移动；独立菜单没有额外开关动画。' },
      { name: '整体禁用', html: `<koma-menu label="不可用操作" disabled><button type="button">编辑</button><a href="${exampleHref('projects', 'menu')}">查看项目</a></koma-menu>`, note: '整体禁用阻止激活，且不把不可用项目留在 Tab 顺序。移除组件后恢复原来的角色与 tabindex。' },
    ],
    api: [['默认 slot', '原生 button、a[href]、hr / [role="separator"]；可动态增删'], ['label · aria-label', '菜单的可访问名称'], ['focusFirst() · focusLast()', '立即聚焦首个 / 最后一个可用项目'], ['select', '可取消；detail: { value, item, originalEvent }；value 优先 data-value，其次 value'], ['disabled · size', '禁用激活；sm / md / lg']],
  },
  {
    id: 'dropdown', name: 'Dropdown', title: '从菜单按钮，到一组操作', category: 'navigation',
    description: '真正的菜单按钮：复用 Popover 的原生自动顶层与定位，但内容是 Menu，而不是任意对话面板。',
    preview: `<koma-dropdown label="草稿操作"><button type="button" slot="trigger">草稿操作 ▾</button><koma-menu label="草稿操作">${menuItems('dropdown')}</koma-menu></koma-dropdown>`,
    initial: 'ArrowDown / ArrowUp 打开并定位两端；选择关闭；Escape 返回触发按钮。',
    keywords: 'dropdown 下拉 菜单 按钮 menu popup popover 原生 顶层 导航',
    code: `<koma-dropdown id="draft-menu">
  <button type="button" slot="trigger">草稿操作</button>
  <koma-menu label="草稿操作">
    <button type="button" value="edit">编辑</button>
    <a href="${exampleHref('workspace', 'dropdown')}" data-value="notes">前往项目工作台</a>
    <hr>
    <button type="button" value="archive" disabled>归档</button>
  </koma-menu>
</koma-dropdown>`,
    states: [
      { name: '菜单弹层', html: `<koma-dropdown label="更多操作"><button type="button" slot="trigger">更多操作 ▾</button><koma-menu label="更多操作">${menuItems('dropdown')}</koma-menu></koma-dropdown>`, note: '保留 Popover 的 trigger 与默认内容 slot、show / hide / toggle 方法。链接打开独立工作台，没有嵌套的隐藏触发器。' },
      { name: '默认按钮与小尺寸', html: `<koma-dropdown label="页面操作" size="sm"><koma-menu label="页面操作" size="sm"><button type="button" value="copy">复制地址</button><a href="${exampleHref('projects', 'dropdown')}">查看项目目录</a></koma-menu></koma-dropdown>`, note: '没有提供 trigger 时使用已有的默认原生按钮；菜单提供自己的可访问名称与原生项目。' },
      { name: '禁用', html: '<koma-dropdown label="暂不可用" disabled><button type="button" slot="trigger">暂不可用 ▾</button><koma-menu label="不可用操作"><button type="button">编辑</button></koma-menu></koma-dropdown>', note: '禁用阻止鼠标、Enter / 空格与方向键激活。' },
      { name: '与 Popover 的边界', html: '<koma-popover label="帮助说明"><button type="button" slot="trigger">说明（Popover）</button><p>任意说明与表单适合 Popover；一组可执行命令适合 Dropdown + Menu。</p></koma-popover>', note: 'Menu 是常驻操作列表；Dropdown 是菜单按钮；Popover 承载任意非菜单内容，不添加菜单键盘规则。' },
    ],
    api: [['trigger slot', '真实原生触发按钮；aria-haspopup="menu" 与展开状态自动维护'], ['默认 slot', '消费者提供 koma-menu 与原生项目'], ['open · show() · hide() · toggle()', '复用 Popover 的即时原生自动顶层生命周期'], ['select · toggle', '选择沿菜单冒泡；可取消选择；展开变化 detail.open'], ['键盘与焦点', '上下键从首 / 尾打开；Escape 返回；外部点击保留外部焦点'], ['motion · disabled', '轻量出现动效服从全局 / 系统减少动态效果；禁用阻止激活']],
  },
];
