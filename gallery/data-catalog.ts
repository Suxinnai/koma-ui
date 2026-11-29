import type { Example } from './catalog.js';
import type { KomaTable, TableColumn } from '../src/components/table.js';
import type { KomaTree, TreeNode } from '../src/components/tree.js';

const configured = new WeakSet<Element>();
type Project = { id: string; name: string; tasks: number; description: string };
const columns: TableColumn<Project>[] = [
  { key: 'name', label: '项目', sortable: true },
  { key: 'tasks', label: '事项', align: 'end', sortable: true },
  { key: 'description', label: '详情', render: (value, row) => {
    const container = document.createElement('div');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '详情';
    button.setAttribute('aria-label', `${row.name}的详情`);
    button.setAttribute('aria-expanded', 'false');
    const detail = document.createElement('p');
    detail.textContent = String(value);
    detail.hidden = true;
    button.addEventListener('click', () => {
      detail.hidden = !detail.hidden;
      button.setAttribute('aria-expanded', String(!detail.hidden));
    });
    container.append(button, detail);
    return container;
  } },
];

/** Call after gallery markup insertion. Repeated calls leave existing live state untouched. */
export function initializeDataExamples(root: ParentNode): void {
  const hosts = [...root.querySelectorAll<HTMLElement>('[data-data-table], [data-data-tree]')];
  if (root instanceof HTMLElement && root.matches('[data-data-table], [data-data-tree]')) hosts.unshift(root);
  for (const host of hosts) {
    if (configured.has(host)) continue;
    if (host.hasAttribute('data-data-table')) {
      const table = host as KomaTable<Project>;
      table.columns = columns;
      table.rows = host.dataset.dataTable === 'empty' || host.hasAttribute('loading') ? [] : [
        { id: 'paper', name: '纸上计划', tasks: 12, description: '整理需求，留下下一步的空间。' },
        { id: 'ink', name: '墨色研究', tasks: 3, description: '这段详情由真实按钮在本地展开，不请求网络。' },
        { id: 'lime', name: '青柠界面', tasks: 8, description: '清晰的结构，不额外制造动静。' },
      ];
    } else {
      const tree = host as KomaTree;
      const items: TreeNode[] = [
        { value: 'project', label: '项目文件', expanded: true, children: [
          { value: 'draft', label: '草稿', children: [{ value: 'notes', label: '灵感笔记' }, { value: 'sketch', label: '界面速写' }] },
          { value: 'assets', label: '素材' },
          { value: 'archive', label: '已锁定归档', disabled: true },
        ] },
        { value: 'readme', label: '项目说明' },
      ];
      tree.items = host.dataset.dataTree === 'empty' ? [] : items;
    }
    configured.add(host);
  }
}

export const dataExamples: Example[] = [
  {
    id: 'list', name: 'List', title: '一项一项，保留原样', category: 'display',
    description: '墨线分隔与纸签空态，保留真实子元素。切换加载仅演示本地状态，不伪造请求。',
    preview: '<div class="material-study"><koma-list data-study-list label="待办清单" loading-label="加载状态演示（没有请求）"><div>整理今天的灵感</div><a href="#component-table">查看表格示例</a><button type="button" data-list-read aria-pressed="false">在本页标记这行已读</button></koma-list><button class="study-action" type="button" data-list-loading>切换加载 / 内容</button></div>',
    initial: '行内链接和按钮保留原生行为；可反复切换加载与已读', keywords: 'list 列表 展示 slot 空 加载',
    code: '<koma-list label="待办清单">\n  <div>整理今天的灵感</div>\n  <a href="/projects">查看项目</a>\n</koma-list>',
    states: [
      { name: '保留真实元素', html: '<koma-list label="资料"><a href="#component-tree">浏览文件树</a><div>子元素不会被复制或替换。</div></koma-list>', note: '链接跳转会显示被筛选的目标；从状态弹窗跳出时先关闭弹窗，再聚焦真实目标。节点与原有监听器保持不变。' },
      { name: '加载', html: '<koma-list label="项目" loading loading-label="正在读取项目"></koma-list>', note: '只表达调用方提供的忙碌状态；组件不发起请求。' },
      { name: '空列表', html: '<koma-list label="项目" empty-label="还没有项目"></koma-list>', note: '没有可见列表项时显示明确的空状态。' },
    ],
    api: [['label · aria-label', '列表的可访问名称'], ['默认 slot', '真实列表项；不复制调用方 DOM'], ['loading · loading-label', '布尔忙碌状态与说明'], ['empty-label', '没有可见列表项时的说明']],
  },
  {
    id: 'table', name: 'Table', title: '像翻开一页墨线账本', category: 'display',
    description: '按内容分栏、数字对齐与折线排序标；三列示例直接适配卡片，详情在原单元格内展开。',
    preview: '<koma-table data-data-table caption="项目进度" size="sm"></koma-table>',
    initial: '点击列标题排序；详情按钮仅展开本地内容', keywords: 'table 表格 数据 排序 sort columns rows renderer 空 loading 非虚拟化',
    code: `<koma-table id="projects" caption="项目进度"></koma-table>
<script type="module">
const table = document.querySelector('#projects');
table.columns = [
  { key: 'name', label: '项目', sortable: true },
  { key: 'tasks', label: '事项', align: 'end', sortable: true },
];
table.rows = [{ id: 'paper', name: '纸上计划', tasks: 12 }];
table.addEventListener('sort', event => console.log(event.detail));
</script>`,
    states: [
      { name: '可排序', html: '<koma-table data-data-table caption="项目进度" size="sm"></koma-table>', note: '点击列头，墨标与行位分别收稳。列宽跟随内容，详情展开不挤动相邻列；.sort 代码赋值静默，不播放重排或派发事件。' },
      { name: '加载', html: '<koma-table data-data-table loading caption="等待项目" loading-label="正在读取项目"></koma-table>', note: '仅表达加载状态，不伪造抓取过程或进度。' },
      { name: '空表格', html: '<koma-table data-data-table="empty" caption="项目清单" empty-label="还没有项目"></koma-table>', note: '保留账页表头和明确空态。真正的宽表可通过 ::part(table) 显式设置 min-inline-size，在具名区域滚动；普通三列无需横滚。' },
    ],
    api: [['.columns: TableColumn[]', 'key / label / align / sortable / render(value, row, index)'], ['.rows · .rowKey', '数据数组；稳定键字段默认 id；不会原地排序'], ['.sort · sort', '排序状态或 null；代码写入静默，用户操作发事件'], ['caption · loading · empty-label', '表格名称、忙碌状态与空状态'], ['render 返回值', 'Node / string / number / null；默认文本安全，无虚拟化或编辑网格承诺']],
  },
  {
    id: 'tree', name: 'Tree', title: '层级展开，焦点有路', category: 'display',
    description: '单选树使用稳定 value 标识节点。方向键移动与展开，选择和焦点相互独立；不是表单控件，也不是 TreeSelect。',
    preview: '<koma-tree data-data-tree label="项目文件" value="assets"></koma-tree>',
    initial: '点击文件夹名称或箭头展开 / 收起；方向键移动', keywords: 'tree 树 目录 层级 展开 折叠 roving selection 非虚拟化',
    code: `<koma-tree id="files" label="项目文件" value="notes"></koma-tree>
<script type="module">
const tree = document.querySelector('#files');
tree.items = [{ value: 'drafts', label: '草稿', expanded: true,
  children: [{ value: 'notes', label: '灵感笔记' }] }];
tree.addEventListener('change', event => console.log(event.detail.value));
tree.addEventListener('expand', event => console.log(event.detail.values));
</script>`,
    states: [
      { name: '层级与禁用', html: '<koma-tree data-data-tree label="项目目录" value="assets"></koma-tree>', note: '点击文件夹名称或按 Enter 会选中并展开 / 收起；箭头图标只切换展开，空格只选中。方向键跳过禁用节点；折叠分组同时 hidden 和 inert。RTL 的左右键按方向镜像。' },
      { name: '空目录', html: '<koma-tree data-data-tree="empty" label="项目目录" empty-label="还没有文件"></koma-tree>', note: '空目录保留可聚焦树入口及真实空状态，不伪造子节点。' },
    ],
    api: [['.items: TreeNode[]', 'value（全树唯一）/ label / disabled / expanded / children'], ['value 属性 · .value', '属性是初始默认选择；实时属性读写当前选择且静默'], ['.expanded: string[]', '实时展开值列表；代码写入静默'], ['change · expand', '用户选择：{ value }；用户展开/折叠：{ values: string[] }'], ['键盘', '上下 / Home / End 移动；左右展开/折叠；Enter 激活文件夹并选中，空格只选中；非虚拟化']],
  },
];
