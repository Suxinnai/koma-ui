import type { Example } from './catalog.js';
import { exampleHref } from './example-pages.js';

const iconNames = ['search', 'check', 'close', 'chevron-up', 'chevron-right', 'chevron-down', 'chevron-left', 'arrow-up', 'arrow-right', 'arrow-down', 'arrow-left', 'file', 'calendar', 'info', 'edit', 'menu'];
const iconStudy = iconNames.map(name => `<span style="display:inline-flex;align-items:center;gap:6px"><koma-icon name="${name}"></koma-icon>${name}</span>`).join('');
const tiles = '<article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">01</span><strong>灵感</strong><p>先记下来</p></article><article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">02</span><strong>草稿</strong><p>动手试试</p></article><article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">03</span><strong>整理</strong><p>留住节奏</p></article>';
const gridTiles = `${tiles}<article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">04</span><strong>反馈</strong><p>认真听听</p></article><article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">05</span><strong>修订</strong><p>再进一步</p></article><article class="layout-tile"><span class="layout-tile-index" aria-hidden="true">06</span><strong>交付</strong><p>完整呈现</p></article>`;
const longTiles = '<article class="layout-tile"><strong>短内容</strong><p>清楚的起点。</p></article><article class="layout-tile"><strong>长文件名</strong><p>research-notes-without-any-convenient-breaks-final-review.txt</p></article><article class="layout-tile"><strong>窄了就换行</strong><p>容器变化，文字不裁切。</p></article>';

export const foundationExamples: Example[] = [
  {
    id: 'icon', name: 'Icon', title: '小小笔画，明确含义', category: 'foundation',
    description: '原创墨线笔画，切换图形时重新落笔；装饰与具名图标保持清楚的语义。',
    preview: `<div class="material-study icon-study"><div class="icon-specimen"><koma-icon data-study-icon name="calendar" label="日历图标" size="lg"></koma-icon><span>一笔一笔，形状有来处。</span></div><button class="study-action" type="button" data-icon-cycle>换个笔画 ↗</button><koma-link href="${exampleHref('icon-notes', 'icon')}"><koma-icon name="file"></koma-icon> 阅读这条说明</koma-link><p class="example-anchor-note">独立说明页包含装饰图标、具名图标与真实链接的用法。</p></div>`,
    initial: '点击换形，观察墨线重新描出；不请求外部图标',
    keywords: 'icon 图标 SVG search check close chevron arrow file calendar info edit menu',
    code: `<koma-icon name="info" label="补充说明"></koma-icon>\n<koma-link href="${exampleHref('icon-notes', 'icon')}"><koma-icon name="file"></koma-icon> 阅读图标说明</koma-link>`,
    states: [
      { name: '完整笔画集', html: `<koma-space gap="lg">${iconStudy}</koma-space>`, note: '图标旁已有文字，因此这一组全部是装饰。方向名称明确表示图形方向，不擅自翻转 RTL 图标。' },
      { name: '具名与尺寸', html: '<koma-space><koma-icon name="check" label="已完成" size="sm"></koma-icon><koma-icon name="search" label="搜索"></koma-icon><koma-icon name="menu" label="菜单" size="lg"></koma-icon></koma-space>', note: 'label 提供图片名称，不把图标伪装成按钮。可操作图标应放入真正的按钮或链接。' },
    ],
    api: [['name', iconNames.join(' / ') + '；未知名称回退为 info'], ['label', '非空时 SVG 为具名 img；缺省或空白时 aria-hidden'], ['size', 'sm / md（默认）/ lg'], ['part · tokens', 'icon；--koma-icon-size / --koma-icon-stroke；继承墨色']],
  },
  {
    id: 'typography', name: 'Typography', title: '层级由语义开始', category: 'foundation',
    description: '标题有墨线层次，正文保留呼吸；切换语义层级时轻轻收稳，不让输入文字跳动。',
    preview: '<div class="material-study typography-study"><koma-flex direction="column" gap="sm"><koma-typography variant="overline">DOCUMENT / HEADING</koma-typography><koma-typography data-study-type level="3">把小小的灵感，整理成章</koma-typography><koma-typography>留出呼吸，也保留清楚的阅读顺序。</koma-typography><koma-typography variant="caption">level 改变真实标题标签；size 只调整外观。</koma-typography></koma-flex><p class="study-result" data-type-status role="status">当前标签：&lt;h3&gt; · 三级标题</p><button class="study-action" type="button" data-type-level>切为二级标题（H2）</button></div>',
    initial: '不只是字号：切换真实 h2 / h3，正文保持 p', keywords: 'typography heading paragraph 标题 段落 文字 层级',
    code: '<koma-typography level="2">项目概览</koma-typography>\n<koma-typography>这里放入真实段落与 <strong>强调文字</strong>。</koma-typography>\n<koma-typography variant="caption">补充说明</koma-typography>',
    states: [
      { name: '段落与长内容', html: '<koma-typography>保留 <strong>原始强调节点</strong>，并让没有空格的长内容安全换行：abcdefghijklmnopqrstuvwxyz0123456789abcdefghijklmnopqrstuvwxyz0123456789abcdefghijklmnopqrstuvwxyz0123456789。</koma-typography>', note: '不使用截断隐藏内容；slot 子节点与监听器不会因为切换层级被复制。' },
      { name: '语义和外观独立', html: '<koma-flex direction="column" gap="sm"><koma-typography level="3" size="sm">三级标题，紧凑尺寸</koma-typography><koma-typography variant="heading">未指定层级的 heading 默认使用 h2</koma-typography><koma-typography level="4" variant="body">这仍然是真实 h4，只使用正文外观</koma-typography></koma-flex>', note: '有 level 时始终使用对应 h1–h6。无有效 level 时，heading 用 h2，其余 variant 用 p。' },
    ],
    api: [['level', '1–6：真实 h1–h6；无效值按未指定处理'], ['variant', 'body / lead / caption / overline / heading；有 level 时默认 heading，否则 body'], ['size', 'sm / md / lg，共享字号 token'], ['slot · part', '默认 slot；text；共享 --koma-font-size / 墨色 / 弱化色']],
  },
  {
    id: 'link', name: 'Link', title: '链接，就做真实的链接', category: 'navigation',
    description: '像笔尖压过纸面，悬停、聚焦与按下各有细线；地址和浏览器操作依然真实。',
    preview: `<koma-space gap="lg"><koma-link href="${exampleHref('link-notes', 'link')}"><koma-icon name="file"></koma-icon> 阅读链接使用说明 ↗</koma-link><koma-link href="${exampleHref('link-notes', 'link')}" disabled>暂不可访问</koma-link></koma-space>`,
    initial: '打开独立说明页；浏览器后退与新窗口保持原生行为', keywords: 'link anchor href 链接 导航 disabled download target rel',
    code: `<koma-link href="${exampleHref('link-notes', 'link')}">阅读链接使用说明</koma-link>\n<koma-link href="${exampleHref('link-notes', 'link')}" target="_blank">新窗口阅读说明</koma-link>\n<koma-link href="${exampleHref('projects', 'link')}" disabled>暂不可用</koma-link>\n<!-- 将示例网址替换为你的真实页面；download 和 click 的 preventDefault() 保持原生行为。 -->`,
    states: [
      { name: '长链接文字', html: `<div class="material-study"><koma-link href="${exampleHref('project', 'link')}">阅读项目说明：project-notes-with-a-very-long-title-that-stays-readable</koma-link><koma-link href="${exampleHref('workspace', 'link')}">前往项目工作台 ↗</koma-link></div>`, note: '两个链接分别打开完整项目说明和工作台页面，不再只滚动到卡片中的下一段。消费者仍可取消默认导航。' },
      { name: '新窗口保护', html: `<koma-link href="${exampleHref('link-notes', 'link')}" target="_blank" rel="help">在新窗口阅读链接说明 <koma-icon name="arrow-right"></koma-icon></koma-link>`, note: '相对地址保留部署目录，打开独立说明页；自动合并 noopener noreferrer，同时保留 help。' },
      { name: '禁用', html: `<koma-link href="${exampleHref('projects', 'link')}" disabled>当前链接不可用</koma-link>`, note: '禁用时不导航、不进入 Tab 顺序；不靠移除下划线假装禁用。' },
    ],
    api: [['href · target · rel · download', '转交真正 anchor；download 支持空值或建议文件名'], ['disabled', '阻止导航并移除内部 anchor 的焦点入口'], ['aria-label · aria-current', '转交内部 anchor；默认 slot 是可见链接名称'], ['click() · focus(options?)', '委托原生 anchor；正常 click 取消机制保持有效'], ['part · size', 'link；sm / md / lg；共享墨色与聚焦强调色']],
  },
  {
    id: 'divider', name: 'Divider', title: '轻轻分开两组内容', category: 'layout',
    description: '一条有收笔和刻度的纸面分隔，方向切换时轻描，不制造额外容器。',
    preview: '<div class="material-study"><div class="divider-study"><koma-divider data-study-divider></koma-divider></div><button class="study-action" type="button" data-divider-orientation>横线 / 竖线</button></div>',
    initial: '点击切换方向；线条收笔，separator 语义同步', keywords: 'divider separator 分隔 分割线 orientation',
    code: '<koma-divider></koma-divider>\n<koma-space><span>草稿</span><koma-divider orientation="vertical"></koma-divider><span>归档</span></koma-space>',
    states: [{ name: '纵向长度', html: '<koma-space><span>第一组</span><koma-divider orientation="vertical" style="--koma-divider-length:3em"></koma-divider><span>第二组</span></koma-space>', note: '默认纵线长 1.5em；长度可通过 token 调整，间距交给父布局。' }],
    api: [['orientation', 'horizontal（默认）/ vertical；无效值回退 horizontal'], ['part · tokens', 'line；--koma-divider-length（纵向）；共享 --koma-border']],
  },
  {
    id: 'space', name: 'Space', title: '行内的小组，窄了就换行', category: 'layout',
    description: '短纸签留出刚好的间距；改变 gap 时原位重排，不重建任何标签。',
    preview: `<div class="material-study layout-study"><koma-space data-study-space gap="sm"><koma-tag>设计笔记</koma-tag><koma-tag variant="accent">纸与墨</koma-tag><koma-tag>待整理</koma-tag><koma-link href="${exampleHref('project', 'space')}">查看项目</koma-link></koma-space><button class="study-action" type="button" data-layout-gap>疏一点 / 紧一点</button></div>`,
    initial: '改变的是间距与位置，不是子节点或事件', keywords: 'space inline wrap gap 行内 间距 换行',
    code: `<koma-space gap="sm">\n  <koma-tag>设计笔记</koma-tag>\n  <koma-tag>待整理</koma-tag>\n  <koma-link href="${exampleHref('project', 'space')}">查看项目说明</koma-link>\n</koma-space>`,
    states: [{ name: '窄容器与长内容', html: '<div class="material-study layout-study" style="max-inline-size:18rem"><koma-space data-study-space gap="sm"><koma-tag>第一项</koma-tag><koma-tag>第二项</koma-tag><span>long-content-without-spaces-still-wraps-within-the-parent-container</span></koma-space><button class="study-action" type="button" data-layout-gap>对比间距</button></div>', note: '间距变化有局部重排，窄容器仍真实换行，不添加子元素 margin。减动模式直接就位。' }],
    api: [['gap', 'none / xs / sm（默认）/ md / lg / xl；无效值回退 sm'], ['part · slot', 'base；默认 slot，真实子元素参与布局'], ['spacing tokens', '--koma-space-1 / 2 / 4 / 6 / 8，默认 4 / 8 / 16 / 24 / 32px']],
  },
  {
    id: 'flex', name: 'Flex', title: '让一行，或一列各就其位', category: 'layout',
    description: '一行或一列，纸签顺着结构重新归位；布局本身不加边框，不当成假按钮。',
    preview: `<div class="material-study layout-study"><koma-flex data-study-flex direction="row" gap="sm">${tiles}</koma-flex><p class="study-result" data-layout-direction-status role="status">当前：横排（row）</p><button class="study-action" type="button" data-layout-direction>切换为纵排</button></div>`,
    initial: '默认横排；按钮切换真实主轴，原始节点不变', keywords: 'flex direction wrap align justify gap 布局 弹性',
    code: `<koma-flex direction="row" wrap="wrap" align="center" justify="between" gap="md">\n  <strong>项目标题</strong>\n  <koma-link href="${exampleHref('project', 'flex')}">查看项目详情</koma-link>\n</koma-flex>`,
    states: [
      { name: '纵向阅读', html: `<div class="material-study"><koma-flex direction="column" align="start" gap="sm"><koma-typography level="3">一个清楚的标题</koma-typography><koma-typography>较长说明按容器宽度自然换行，不剪裁文字。</koma-typography><koma-link href="${exampleHref('workspace', 'flex')}">继续到项目工作台 ↗</koma-link></koma-flex></div>`, note: '纵向分组保留阅读顺序，链接打开独立且内容相符的工作台页面。' },
      { name: '从右向左', html: '<koma-flex dir="rtl" wrap="wrap" justify="start" gap="md"><span>البداية</span><span>الوسط</span><span>النهاية</span></koma-flex>', note: '继承 dir，start / end 对齐跟随布局方向，不硬编码左右。' },
    ],
    api: [['direction', 'row（默认）/ row-reverse / column / column-reverse'], ['wrap', 'nowrap（默认）/ wrap / wrap-reverse'], ['align', 'start / end / center / stretch（默认）/ baseline'], ['justify', 'start（默认）/ end / center / between / around / evenly'], ['gap · validation', 'none / xs / sm / md（默认）/ lg / xl；无效属性各自回退默认'], ['part · tokens', 'base；共享 --koma-space-*；slot 保留原始节点']],
  },
  {
    id: 'grid', name: 'Grid', title: '内容多了，自然排开', category: 'layout',
    description: '六张纸签对比三列两行与两列三行；位置、卡片尺寸和下方留白同步过渡，文字不被拉伸，连点从当前画面接续。',
    preview: `<div class="material-study layout-study"><koma-grid data-study-grid columns="3" min-width="3.5rem" gap="sm">${gridTiles}</koma-grid><p class="study-result" data-layout-columns-status role="status">当前设置：3 列 · 6 个项目</p><button class="study-action" type="button" data-layout-columns>切换为 2 列</button></div>`,
    initial: '默认三列两行；点按钮比较两列三行', keywords: 'grid responsive columns min-width gap 网格 响应式',
    code: '<koma-grid columns="3" min-width="3.5rem" gap="sm">\n  <article>灵感</article>\n  <article>草稿</article>\n  <article>整理</article>\n  <article>反馈</article>\n  <article>修订</article>\n  <article>交付</article>\n</koma-grid>\n<!-- 小纸签用 3.5rem；一般内容可改为 14rem。columns 为上限，窄容器仍会减少列数。 -->',
    states: [
      { name: '自适应列数', html: `<div class="material-study layout-study"><koma-grid data-study-grid columns="3" min-width="3.5rem" gap="sm">${gridTiles}</koma-grid><p class="study-result" data-layout-columns-status role="status">当前设置：3 列 · 6 个项目</p><button class="study-action" type="button" data-layout-columns>切换为 2 列</button></div>`, note: '三列两行与两列三行之间平滑改变真实位置和尺寸，不缩放文字。连续切换从当前画面接续；宽度不足时仍自然减少列数，关闭动效时直接到位。' },
      { name: '窄容器', html: `<div style="max-inline-size:15rem"><koma-grid columns="3" min-width="14rem">${longTiles}</koma-grid></div>`, note: '小于理想列宽时回落一列；完整长文件名换行，不产生无意义横滚。' },
    ],
    api: [['columns', '可选 1–12 整数，表示最大列数；缺省/无效时自动列数'], ['min-width', '正数 px / rem / em / ch / vw / vi / %；缺省/无效时 token 或 14rem'], ['gap', 'none / xs / sm / md（默认）/ lg / xl'], ['part · tokens', 'base；--koma-grid-min-width / --koma-space-*；默认 slot 真实子元素']],
  },
];
