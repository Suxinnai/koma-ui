import { foundationExamples } from './foundation-catalog.js';
import { dateFileExamples } from './date-file-catalog.js';
import { formExamples } from './form-catalog.js';
import { menuExamples } from './menu-catalog.js';
import { dataExamples } from './data-catalog.js';
import { stateExamples } from './state-catalog.js';
import { overlayExamples } from './overlay-catalog.js';
import { exampleHref } from './example-pages.js';

export type Category = 'all' | 'foundation' | 'layout' | 'navigation' | 'input' | 'display' | 'feedback' | 'overlay';
export interface ComponentState { name: string; html: string; note: string }
export interface Example {
  id: string;
  name: string;
  title: string;
  category: Exclude<Category, 'all'>;
  description: string;
  preview: string;
  initial: string;
  code: string;
  keywords: string;
  states: ComponentState[];
  api: [string, string][];
}

export const categoryLabels: Record<Exclude<Category, 'all'>, string> = {
  foundation: '通用基础',
  layout: '布局容器',
  navigation: '导航',
  input: '数据输入',
  display: '数据展示',
  feedback: '状态反馈',
  overlay: '浮层交互',
};

const plans = '<option value="solo" selected>独自专注</option><option value="team">一起创作</option>';
const rhythms = '<option value="slow" selected>慢慢来</option><option value="focused">专注一点</option><option value="inspired">灵感爆发</option>';
const tabPanels = '<section value="idea" label="灵感"><p class="tab-panel-copy">先让想法自由生长。</p></section><section value="draft" label="草稿"><p class="tab-panel-copy">好想法，值得动手试试。</p></section><section value="finish" label="完成"><p class="tab-panel-copy">收好这一份小小的成就。</p></section>';
const accordionPanels = '<section value="native" label="可以放进原生表单吗？" open>可以。值控件通过 ElementInternals 参与 FormData、校验与重置。</section><section value="motion" label="不想要动画怎么办？">选择关闭动效，或开启系统的减少动态效果。状态变化不会被动画阻塞。</section>';

export const examples: Example[] = [
  {
    id: 'button', name: 'Button', title: '按下蓄力，松开落印', category: 'foundation',
    description: '压缩、反相和碎墨各有节奏；成功勾线由 done() 独立触发。',
    preview: '<div class="stamp-study"><koma-button id="demo-button" size="lg">确认一下 ↗</koma-button><div class="study-secondary"><koma-button id="demo-secondary" variant="secondary" size="sm">再想想</koma-button><button class="small-text-button" type="button" data-stamp-done>演示成功收尾</button></div></div><koma-button id="demo-disabled" variant="ghost" disabled size="sm">暂不可用</koma-button>',
    initial: '按住按钮再松开 · 成功收尾不与点击混淆', keywords: '按钮 确认 primary secondary ghost danger loading size stamp 印章 蓄力',
    code: `<koma-button id="confirm">确认一下</koma-button>
<koma-button variant="secondary">再想想</koma-button>
<koma-button variant="danger">删除</koma-button>
<koma-button loading>处理中</koma-button>
<script type="module">
  const button = document.querySelector('#confirm');
  button.addEventListener('click', () => {
    // 示例只确认本地操作。真实请求成功后再调用 done()。
    button.done();
  });
</script>`,
    states: [
      { name: '落印与完成', html: '<div class="stamp-study"><koma-button size="lg">印一下</koma-button><button class="small-text-button" type="button" data-stamp-done>演示成功收尾</button></div>', note: '按压与释放有独立动作。done() 只由调用方在操作实际成功时触发；此处按钮明确演示完成样式。' },
      { name: '语义', html: '<div class="variant-row"><koma-button>主操作</koma-button><koma-button variant="secondary">次操作</koma-button><koma-button variant="ghost">文本操作</koma-button><koma-button variant="danger">危险操作</koma-button></div>', note: '危险操作有独立语义色，不再与普通确认混用。' },
      { name: '尺寸', html: '<div class="variant-row"><koma-button size="sm">紧凑</koma-button><koma-button>标准</koma-button><koma-button size="lg">宽松</koma-button></div>', note: 'sm / md / lg。触摸设备仍保留至少 44px 的小尺寸操作高度。' },
      { name: '加载与禁用', html: '<div class="variant-row"><koma-button loading>正在处理</koma-button><koma-button disabled>尚不可用</koma-button><koma-button variant="secondary" disabled>次按钮禁用</koma-button></div>', note: 'loading 显示忙碌状态并禁用原生按钮，不伪造任务进度或成功结果。' },
    ],
    api: [['variant', 'primary / secondary / ghost / danger'], ['size', 'sm / md（默认）/ lg'], ['loading · disabled', '布尔属性；阻止用户重复触发'], ['type', 'button / submit / reset；尊重 preventDefault()'], ['done(hold?) · reset()', '成功反馈默认保留 1800ms；0 为常驻；reset 清除']],
  },
  {
    id: 'switch', name: 'Switch', title: '像胶冻，切换也有弹性', category: 'input',
    description: '滑块拉伸、液面铺开、到位回弹；反向切换从当前形态继续。',
    preview: '<koma-switch id="demo-switch" label="灵感提醒" checked size="lg"></koma-switch>', initial: '切换时状态立即生效，动效随后收住', keywords: '开关 状态 通知 toggle gel 胶冻 液体',
    code: '<koma-switch name="notifications" label="灵感提醒" checked></koma-switch>\n<!-- 读取 .checked，监听 change。未开启时不进入 FormData。 -->',
    states: [
      { name: '开与关', html: '<div class="variant-stack"><koma-switch label="接收提醒" checked></koma-switch><koma-switch label="自动归档"></koma-switch></div>', note: 'checked 是当前状态；checked 属性是 form.reset() 的默认状态。' },
      { name: '轻柔模式', html: '<koma-switch label="只保留轻微滑动" motion="subtle" checked></koma-switch>', note: 'motion="subtle" 只移动滑块，不播放拖尾和飞溅；全局关闭及系统减少动态效果仍具有优先级。' },
      { name: '禁用', html: '<div class="variant-stack"><koma-switch label="已开启，不可修改" checked disabled></koma-switch><koma-switch label="已关闭，不可修改" disabled></koma-switch></div>', note: '禁用时不参与表单提交，disabled fieldset 也生效。' },
    ], api: [['checked', '布尔属性默认值；.checked 读写当前状态'], ['name · value', '选中时提交 value，默认 on'], ['change', '用户操作触发；代码赋值不触发']],
  },
  {
    id: 'checkbox', name: 'Checkbox', title: '一项或多项，都清楚', category: 'input',
    description: '两笔勾线落下，纸角轻轻受力；取消时安静收笔。',
    preview: '<div class="checkbox-demo"><koma-checkbox id="demo-checkbox" checked>我喜欢这些小细节</koma-checkbox><koma-checkbox id="demo-checkbox-extra">也想看看新作品</koma-checkbox></div>',
    initial: '已选择 1 项', keywords: '复选框 多选 勾选 偏好',
    code: '<koma-checkbox name="detail" value="yes" checked>我喜欢这些小细节</koma-checkbox>\n<koma-checkbox name="updates" value="yes">也想看看新作品</koma-checkbox>',
    states: [
      { name: '常规', html: '<div class="variant-stack"><koma-checkbox checked>保留项目副本</koma-checkbox><koma-checkbox>接收更新邮件</koma-checkbox></div>', note: '试试空格和连续切换：选中立即生效，两笔勾线随后落定。可见文字就是标签。' },
      { name: '禁用', html: '<div class="variant-stack"><koma-checkbox checked disabled>已锁定的选项</koma-checkbox><koma-checkbox disabled>当前不可选择</koma-checkbox></div>', note: 'checked 与 disabled 独立组合。' },
    ], api: [['checked · required', '选中默认值与原生必填校验'], ['name · value', '只有选中项进入 FormData'], ['input · change', '用户操作各触发一次']],
  },
  {
    id: 'slider', name: 'Slider', title: '慢拖轻盈，快甩有风', category: 'input',
    description: '滑块随速度拉伸；松手后尾迹沿轨道收短，气泡自然归位。',
    preview: '<div class="slider-demo"><koma-slider id="demo-slider" label="灵感浓度" min="0" max="100" step="1" value="60" unit="%"></koma-slider></div>',
    initial: '每步 1% · 慢拖与快甩，数值始终即时', keywords: '滑块 范围 数值 range comet 速度 拖尾',
    code: '<koma-slider name="energy" label="灵感浓度" min="0" max="100" step="1" value="60" unit="%"></koma-slider>\n<!-- 每步 1%；input: 拖动中；change: 提交本次调整。读取 .value。 -->',
    states: [
      { name: '速度与惯性', html: '<koma-slider label="快拖后松开" min="0" max="100" step="1" value="35" unit="%"></koma-slider>', note: '按 1% 即时更新数值，笔触始终贴着轨道，释放时只收短原有尾迹，不再向外飞出弧光。代码赋值与重置直接就位。' },
      { name: '范围', html: '<koma-slider label="帧率" min="12" max="60" step="12" value="24" unit=" fps"></koma-slider>', note: '数值按 min / max / step 约束，支持 Home / End。' },
      { name: '禁用', html: '<koma-slider label="锁定音量" step="1" value="40" unit="%" disabled></koma-slider>', note: '禁用态保留数值可读性。' },
    ], api: [['min · max · step', '原生范围规则；step 可为 any'], ['value · .value', '属性为重置默认值；数字属性读写实时值'], ['unit', '显示在数值后的单位，不改变表单值']],
  },
  {
    id: 'input', name: 'Input', title: '从输入，到清楚的校验', category: 'input',
    description: '聚焦时细线铺开，错误说明清楚落位；连续输入不制造动静。',
    preview: '<koma-input id="demo-input" label="此刻在想什么？" placeholder="写下一个小小的灵感…" maxlength="50" helper="先写下来，之后再慢慢整理。"></koma-input>',
    initial: '已输入 0 / 50 个字符', keywords: '文本 输入框 邮箱 error helper text email',
    code: '<koma-input name="email" label="联系邮箱" type="email" placeholder="you@example.com" required helper="仅用于这个项目的联系。"></koma-input>\n<koma-input label="邮箱" value="not-an-email" error="请输入有效的邮箱地址。"></koma-input>',
    states: [
      { name: '帮助文字', html: '<koma-input label="联系邮箱" type="email" placeholder="you@example.com" helper="只在你明确提交后使用。"></koma-input>', note: '帮助信息通过 aria-describedby 关联，不依赖占位文字作为标签。' },
      { name: '校验错误', html: '<koma-input label="联系邮箱" value="not-an-email" error="请输入有效的邮箱地址。"></koma-input>', note: 'error 同时提供可见说明、aria-invalid 和原生 customError，不只改变颜色。' },
      { name: '只读与禁用', html: '<div class="variant-stack"><koma-input label="项目编号" value="KOMA-024" readonly></koma-input><koma-input label="暂不可编辑" value="等待授权" disabled></koma-input></div>', note: '只读内容仍可选择与提交；禁用内容不提交。' },
      { name: '三种尺寸', html: '<div class="variant-stack"><koma-input label="紧凑" size="sm" placeholder="36px"></koma-input><koma-input label="标准" placeholder="44px"></koma-input><koma-input label="宽松" size="lg" placeholder="52px"></koma-input></div>', note: '与 Button、Select、Number Input 共享尺寸 token。' },
    ], api: [['type', 'text / email / password / search / url / tel'], ['helper · error', '帮助文字 / 外部错误信息'], ['required · readonly · disabled', '原生交互和校验语义'], ['value · .value', '默认值 / 当前字符串'], ['input · change', '输入 / 提交编辑；Enter 可提交外层表单']],
  },
  {
    id: 'radio', name: 'Radio', title: '每一个选项，都有位置', category: 'input',
    description: '墨点顺着选择方向移交，边框轻轻落定；键盘仍是原生单选行为。',
    preview: `<koma-radio id="demo-radio" label="你的创作节奏">${rhythms}</koma-radio>`, initial: '当前选择：慢慢来', keywords: '单选 选项 方案',
    code: `<koma-radio name="workspace" label="工作方式">\n  ${plans}\n</koma-radio>`,
    states: [
      { name: '选项组', html: `<koma-radio label="工作方式">${plans}</koma-radio>`, note: '方向键在组内切换；每个组件使用独立的原生组名。' },
      { name: '禁用选项', html: '<koma-radio label="访问权限"><option value="edit" selected>可编辑</option><option value="review">可审阅</option><option value="admin" disabled>管理员</option></koma-radio>', note: '禁用选项不能被用户选择，也不会作为有效选项提交。' },
    ], api: [['option', 'value / label / selected / disabled；支持动态更新'], ['.value', '读写选中项的字符串值'], ['required · change', '必选校验 / 用户选择事件']],
  },
  {
    id: 'rating', name: 'Rating', title: '喜欢几分，就给几分', category: 'input',
    description: '星色依次铺开，满分只留一小点闪光；清除时安静退色。',
    preview: '<koma-rating id="demo-rating" label="这组组件的手感" max="5" value="3" size="sm"></koma-rating>', initial: '当前评分：3 / 5', keywords: '评分 星星 满意度 stars',
    code: '<koma-rating name="feeling" label="今天的手感" value="3" max="5"></koma-rating>\n<!-- .value: 0..max；0 表示未评分，required 时不通过校验。 -->',
    states: [
      { name: '评分', html: '<koma-rating label="这次体验" value="4"></koma-rating>', note: 'Home / End 跳到首尾；Delete、Backspace 或清除按钮移除评分。' },
      { name: '禁用', html: '<koma-rating label="已归档的评分" value="5" disabled></koma-rating>', note: '锁定后仍保留原生评分含义。' },
    ], api: [['value · max', '默认评分 / 星级总数'], ['.value', '数字当前值；程序赋值静默'], ['change', '用户评分或清除时触发']],
  },
  {
    id: 'tabs', name: 'Tabs', title: '切换内容，不丢上下文', category: 'navigation',
    description: '墨线沿切换方向拉开、收稳，面板轻移；真实内容与输入状态保留。',
    preview: `<koma-tabs id="demo-tabs" label="创作状态">${tabPanels}</koma-tabs>`, initial: '当前面板：灵感', keywords: '标签页 面板 导航 tabs',
    code: `<koma-tabs label="创作状态">\n  ${tabPanels}\n</koma-tabs>\n<!-- change.detail: { index, value, label }。面板内容保留原 DOM。 -->`,
    states: [
      { name: '常规面板', html: `<koma-tabs label="示例视图">${tabPanels}</koma-tabs>`, note: '方向键切换，Home / End 跳首尾。每个标签都关联真实 tabpanel。' },
      { name: '禁用标签', html: '<koma-tabs label="访问区域"><section value="overview" label="概览">这里是概览。</section><section value="locked" label="未解锁" disabled>受限内容</section><section value="history" label="历史">这里是历史记录。</section></koma-tabs>', note: '键盘会跳过不可用标签，内容的事件监听与输入状态不会被复制丢失。' },
    ], api: [['section', 'value / label / disabled；内部放真实面板内容'], ['selected · .selected', '默认索引 / 当前索引'], ['.value', '当前标签值'], ['change', '仅用户切换时触发，带 index / value / label']],
  },
  {
    id: 'progress', name: 'Progress', title: '展示真实进度，不猜测', category: 'feedback',
    description: '前沿墨尖随真实数值前进，达到 100% 才描出完成勾线。',
    preview: '<div class="progress-demo"><koma-progress id="demo-progress" label="本地计时演示进度" value="0"></koma-progress><div class="progress-actions"><koma-button id="run-progress" variant="secondary" size="sm">开始演示</koma-button><button id="reset-progress" class="small-text-button" type="button">重置</button></div></div>',
    initial: '0% · 本地计时演示，不执行上传或下载', keywords: '进度条 加载 progress',
    code: '<koma-progress id="progress" label="任务进度" value="0"></koma-progress>\n<script type="module">\n  const progress = document.querySelector(\'#progress\');\n  // 在真实任务的进度回调中赋值，而不是用计时器猜测进度。\n  progress.value = 40;\n  progress.addEventListener(\'complete\', () => console.log(\'已达到 100%\'));\n</script>',
    states: [
      { name: '进度阶段', html: '<div class="variant-stack"><koma-progress label="尚未开始" value="0"></koma-progress><koma-progress label="处理中" value="56"></koma-progress><koma-progress label="完成" value="100"></koma-progress></div>', note: '控件本身不制造进度；0..100 与 aria-valuenow 始终一致。' },
    ], api: [['value · .value', '0..100 的数字'], ['complete', '从小于 100 到 100 时触发，状态已更新'], ['reset()', '恢复到 0，允许下一次完成事件']],
  },
  {
    id: 'toast', name: 'Toast', title: '有消息，不打断', category: 'feedback',
    description: '通知纸片滑入落稳，语义图标随消息描出；关闭立即生效。',
    preview: '<div class="toast-demo"><koma-button id="demo-toast-button" variant="secondary">发一条提示 ↗</koma-button><span class="preview-footnote">右下角显示，可手动关闭</span></div>',
    initial: '等待触发消息', keywords: '消息 提示 轻提示 status toast',
    code: '<koma-toast id="notice"></koma-toast>\n<script type="module">\n  document.querySelector(\'#notice\').show(\'你的操作，已收到。\', {\n    variant: \'info\', duration: 4000,\n  });\n</script>',
    states: [
      { name: '消息类型', html: '<div class="variant-row"><koma-button variant="secondary" data-toast="info">普通消息</koma-button><koma-button data-toast="success">成功消息</koma-button><koma-button variant="danger" data-toast="error">错误消息</koma-button></div>', note: '这是消息样式演示，不代表完成了远程操作。错误消息使用更高的朗读优先级。' },
    ], api: [['show(message, options?)', '显示纯文本，不解析 HTML'], ['duration', '默认 4000ms；0 为常驻'], ['variant', 'info / success / error'], ['hide()', '立即关闭并清理计时器']],
  },
  {
    id: 'tooltip', name: 'Tooltip', title: '补充说明，恰到好处', category: 'overlay',
    description: '带折角的小便签，从触发器旁轻轻展开；键盘和轻触也可阅读。',
    preview: '<koma-tooltip id="demo-tooltip" text="让反馈更清晰，而不是让界面更嘈杂。"><button id="tooltip-trigger" class="tooltip-target" type="button">什么是「刚刚好」？ ↗</button></koma-tooltip>',
    initial: '悬停、聚焦或轻触', keywords: '工具提示 解释 悬浮 tooltip',
    code: '<koma-tooltip text="让反馈更清晰。">\n  <button type="button">什么是刚刚好？</button>\n</koma-tooltip>',
    states: [
      { name: '自带触发器', html: '<koma-tooltip label="更多说明" text="提示不是交互容器，不放入按钮或链接。"></koma-tooltip>', note: '不提供子元素时，生成真正的原生帮助按钮。' },
      { name: '自定义触发器', html: '<koma-tooltip text="保留原按钮名称，说明通过 aria-describedby 关联。"><button type="button" class="plain-button">查看说明</button></koma-tooltip>', note: '插槽使用原生按钮。描述在同一 DOM 作用域关联，避免跨 Shadow DOM 的无效 ID 引用。' },
    ], api: [['text', '纯文本提示内容'], ['label', '可选触发器名称，不覆盖已提供的按钮文字'], ['默认插槽', '原生触发按钮；无内容时使用内置按钮']],
  },
  {
    id: 'select', name: 'Select', title: '从多个选择中，准确选中', category: 'input',
    description: '主题菜单与清楚的勾选，选定后轻描一笔；保留原生键盘与表单行为。',
    preview: '<koma-select id="demo-select" label="项目类型" name="category" value="animation"><option value="animation">动画练习</option><option value="interface">交互设计</option><option value="illustration">插画创作</option></koma-select>',
    initial: '当前选择：动画练习', keywords: '选择器 下拉 单选 select option',
    code: '<koma-select name="category" label="项目类型" placeholder="选择项目类型" required>\n  <option value="animation">动画练习</option>\n  <option value="interface">交互设计</option>\n</koma-select>',
    states: [
      { name: '占位与必选', html: '<koma-select label="项目类型" placeholder="请选择" required helper="支持方向键、键盘搜索与 Escape 收起。"><option value="animation">动画练习</option><option value="interface">交互设计</option></koma-select>', note: '占位项是空值，required 时必须选择有效内容。支持 base-select 的浏览器显示主题菜单，其他浏览器保留系统选择器。' },
      { name: '错误与禁用', html: '<div class="variant-stack"><koma-select label="访问权限" error="请选择一个可用权限。" placeholder="请选择"><option value="edit">编辑</option></koma-select><koma-select label="归档类型" disabled><option>只读归档</option></koma-select></div>', note: '支持 helper / error，禁用选项不会作为有效选择提交。' },
    ], api: [['option', 'value / selected / disabled，支持动态选项'], ['value · .value', '重置默认值 / 当前选择'], ['placeholder · required', '空值占位与原生必填校验'], ['input · change', '用户操作事件']],
  },
  {
    id: 'textarea', name: 'Textarea', title: '多一点空间，写完整想法', category: 'input',
    description: '聚焦时沿装订边描线，输入与字数保持安静；原生多行编辑不吞 Enter。',
    preview: '<koma-textarea id="demo-textarea" label="创作备忘" placeholder="下一次，想试试什么？" rows="3" maxlength="120" counter></koma-textarea>',
    initial: '多行编辑 · 最多 120 字', keywords: '文本域 多行 文本 字数 textarea',
    code: '<koma-textarea name="notes" label="创作备忘" rows="4" maxlength="240" counter helper="记录想法，不急着定稿。"></koma-textarea>',
    states: [
      { name: '字数与帮助', html: '<koma-textarea label="项目说明" value="让每一个日常交互，都有一点鲜活的回应。" rows="4" maxlength="120" counter helper="最多 120 个字符，可拖动右下角调整高度。"></koma-textarea>', note: '原生多行编辑，保留选区与输入法组合输入。' },
      { name: '校验错误', html: '<koma-textarea label="说明" error="请补充这次变更的说明。" rows="3" required></koma-textarea>', note: '错误信息与原生校验一致，不只显示红色边框。' },
    ], api: [['value · .value', '重置默认值 / 实时字符串'], ['rows · maxlength · minlength', '原生行数及长度限制'], ['counter', '显示当前字符数与上限'], ['helper · error', '说明与外部校验错误']],
  },
  {
    id: 'number-input', name: 'Number Input', title: '加一减一，也有边界', category: 'input',
    description: '加减时数字按方向轻落，按钮符号短促回应；手动输入不晃动。',
    preview: '<koma-number-input id="demo-number-input" label="关键帧数量" value="12" min="1" max="60" step="1"></koma-number-input>',
    initial: '当前数量：12', keywords: '数字 步进 数量 number input counter',
    code: '<koma-number-input name="frames" label="关键帧数量" min="1" max="60" step="1" value="12"></koma-number-input>',
    states: [
      { name: '范围与步长', html: '<koma-number-input label="时长（秒）" value="1.5" min="0.5" max="5" step="0.5" helper="每次增加或减少 0.5 秒。"></koma-number-input>', note: '手动输入不在编辑途中被强行改写；范围与步长问题由原生 validity 说明。' },
      { name: '只读与禁用', html: '<div class="variant-stack"><koma-number-input label="已锁定帧数" value="24" readonly></koma-number-input><koma-number-input label="等待权限" value="12" disabled></koma-number-input></div>', note: '步进按钮不提交外层表单，达到边界后不能继续越界。' },
    ], api: [['.value', 'number 或 null（空值）'], ['min · max · step', '原生数字范围和步长'], ['input · change', '用户编辑与步进操作事件'], ['required · readonly · disabled', '表单语义与可用状态']],
  },
  {
    id: 'dialog', name: 'Dialog', title: '重要的事，留一个完整空间', category: 'overlay',
    description: '纸页轻展、标题与正文依次落位；焦点和内容立即可用。',
    preview: '<div class="overlay-example"><koma-button variant="secondary" data-dialog-open>打开对话框 ↗</koma-button><koma-dialog heading="给想法留个位置" description="原生模态对话框演示，不会提交数据。"><p>焦点被限制在这里。试试 Tab，或按 Escape 返回。</p><div slot="footer" class="variant-row"><koma-button variant="secondary" data-dialog-close>取消</koma-button><koma-button data-dialog-close="confirmed">知道了</koma-button></div></koma-dialog></div>',
    initial: '焦点管理 · Escape · 返回触发器', keywords: '弹窗 对话框 模态 modal dialog',
    code: '<koma-button id="open-dialog">打开</koma-button>\n<koma-dialog id="dialog" heading="给想法留个位置" description="可以按 Escape 返回。">\n  <p>这里放真实内容或表单。</p>\n</koma-dialog>\n<script type="module">\n  document.querySelector(\'#open-dialog\').addEventListener(\'click\', () => {\n    document.querySelector(\'#dialog\').showModal();\n  });\n</script>',
    states: [
      { name: '确认流程', html: '<div class="overlay-example"><koma-button data-dialog-open>打开确认弹窗</koma-button><koma-dialog heading="确认这次本地演示" description="这是一个确认交互示例，不会执行删除或远程操作。"><p>确认后返回 confirmed，取消后返回空结果。</p><div slot="footer" class="variant-row"><koma-button variant="secondary" data-dialog-close>取消</koma-button><koma-button data-dialog-close="confirmed">确认</koma-button></div></koma-dialog></div>', note: '开启时轻展纸面；关闭立即生效，不等待动画。Tab / Shift+Tab 在弹窗内循环，关闭后返回触发器。' },
    ], api: [['heading · description', '可见标题与辅助说明'], ['showModal() · close(value?)', '打开顶层模态 / 关闭并返回结果'], ['open · .open', '可反映和控制打开状态'], ['cancel · close', 'cancel 可阻止；close.detail.returnValue 为返回值']],
  },
  {
    id: 'popover', name: 'Popover', title: '就地展开，不打断上下文', category: 'overlay',
    description: '从触发器一侧展开小纸面，自动避让边缘，不让按钮跟着弹跳。',
    preview: '<koma-popover id="demo-popover" label="项目操作"><button slot="trigger" class="plain-button" type="button">项目操作 ···</button><div class="popover-menu"><p class="menu-caption">这个本地示例</p><button type="button" data-popover-message="已选中：复制项目链接">复制链接示例</button><button type="button" data-popover-message="已选中：查看项目详情">查看详情示例</button></div></koma-popover>',
    initial: '非模态浮层 · 不锁住页面焦点', keywords: '气泡 浮层 操作 popover',
    code: '<koma-popover label="项目操作">\n  <button slot="trigger" type="button">项目操作</button>\n  <div><p>这里可以放原生按钮、链接或表单。</p></div>\n</koma-popover>',
    states: [
      { name: '操作菜单', html: '<koma-popover label="可用操作"><button slot="trigger" class="plain-button" type="button">查看操作 ···</button><div class="popover-menu"><button type="button" data-popover-message="选中了查看说明">查看说明</button><button type="button" data-popover-message="选中了本地演示">本地演示</button></div></koma-popover>', note: '非模态，不限制 Tab；Escape 关闭后返回触发器，外部点击则保留外部焦点。' },
    ], api: [['slot="trigger"', '自定义原生触发器；也可使用内置按钮'], ['默认插槽', '浮层内容，可包含真实交互控件'], ['show() · hide() · toggle()', '代码控制；.open 反映当前状态'], ['toggle', 'detail.open；外部关闭也同步状态']],
  },
  {
    id: 'accordion', name: 'Accordion', title: '信息按需展开，内容原地保留', category: 'display',
    description: '纸角展开、加号收成横线；收起立即隐藏内容，不等待动画。',
    preview: `<koma-accordion id="demo-accordion" label="使用说明">${accordionPanels}</koma-accordion>`, initial: '点击标题展开 · 支持键盘', keywords: '折叠 手风琴 展开 FAQ accordion',
    code: `<koma-accordion label="使用说明" multiple>\n  ${accordionPanels}\n</koma-accordion>`,
    states: [
      { name: '单项展开', html: `<koma-accordion label="单项说明">${accordionPanels}</koma-accordion>`, note: '默认同时只展开一项，不销毁内容中的输入和事件。' },
      { name: '多项与禁用', html: '<koma-accordion label="项目帮助" multiple><section value="a" label="第一项" open>第一项保持展开。</section><section value="b" label="第二项" open>可以同时阅读两项。</section><section value="c" label="暂不可用" disabled>受限内容。</section></koma-accordion>', note: 'multiple 允许同时展开；禁用标题不响应操作。' },
    ], api: [['section', 'value / label / open / disabled'], ['multiple', '允许同时展开多个面板'], ['.value', '展开项 value 的字符串数组；赋值静默'], ['change', '用户更改时 detail.values']],
  },
  {
    id: 'badge', name: 'Badge', title: '一句短状态，不靠颜色猜', category: 'display',
    description: '轻纸标签与语义色，状态变化时轻轻落位，不常驻闪动。',
    preview: '<div class="badge-demo"><div class="variant-row"><koma-badge variant="accent" dot data-live-badge>制作中</koma-badge><koma-badge variant="success" dot>已完成</koma-badge><koma-badge>草稿</koma-badge></div><button class="small-text-button" type="button" data-badge-cycle>切换示例标签状态</button></div>',
    initial: '非交互标记 · 纯文本标签', keywords: '徽标 标签 状态 badge tag',
    code: '<koma-badge variant="success" dot>已完成</koma-badge>\n<koma-badge variant="warning">待审阅</koma-badge>',
    states: [
      { name: '语义色', html: '<div class="variant-row"><koma-badge>草稿</koma-badge><koma-badge variant="accent">制作中</koma-badge><koma-badge variant="success">已完成</koma-badge><koma-badge variant="warning">待审阅</koma-badge><koma-badge variant="danger">需调整</koma-badge></div>', note: '每种状态始终配文字，不只依赖颜色辨识。' },
      { name: '尺寸', html: '<div class="variant-row"><koma-badge size="sm" dot>小标签</koma-badge><koma-badge dot>标准标签</koma-badge><koma-badge size="lg" dot>大标签</koma-badge></div>', note: '展示组件有自己的视觉尺寸，不伪装成可点击按钮。' },
    ], api: [['variant', 'neutral / accent / success / warning / danger'], ['dot', '显示装饰性的状态点'], ['默认插槽', '状态文字或轻量内联内容']],
  },
  {
    id: 'avatar', name: 'Avatar', title: '有头像，也有可靠的姓名回退', category: 'display',
    description: '姓名先显示，图片就绪后淡入；加载失败仍保留身份信息。',
    preview: '<div class="avatar-group"><koma-avatar name="林可" size="lg"></koma-avatar><koma-avatar name="陈夏"></koma-avatar><koma-avatar name="Alex Kim" size="sm"></koma-avatar></div>',
    initial: '本页使用姓名缩写，不请求外部图片', keywords: '头像 姓名 用户 avatar image',
    code: '<koma-avatar name="林可" size="lg"></koma-avatar>\n<!-- 提供 src 与 alt 可展示图片；加载失败时回退为姓名。 -->',
    states: [
      { name: '姓名回退', html: '<div class="avatar-group"><koma-avatar name="林可" size="sm"></koma-avatar><koma-avatar name="陈夏"></koma-avatar><koma-avatar name="Alex Kim" size="lg"></koma-avatar></div>', note: '细描边、柔和底色和轻微不规则轮廓。图片与姓名回退共享一个可访问名称；切换图片时保留姓名，不显示破图。' },
    ], api: [['name', '图片缺省或失败时生成姓名缩写'], ['src · alt', '图片地址与可访问说明'], ['size', 'sm / md / lg']],
  },
  {
    id: 'alert', name: 'Alert', title: '消息有层级，也有完整说明', category: 'feedback',
    description: '状态侧线、描线图标与正文各有落位节奏；不抢走当前焦点。',
    preview: '<div class="alert-demo"><koma-alert id="demo-alert" variant="info" heading="只保存在当前页面" dismissible>这是交互演示，不会发送你的数据。</koma-alert><button class="small-text-button" type="button" data-alert-show>重新展开提示</button></div>',
    initial: '内联反馈，不抢走键盘焦点', keywords: '警告 提醒 消息 错误 alert banner',
    code: '<koma-alert variant="warning" heading="还有一项待确认" dismissible>请先检查联系方式，再继续提交。</koma-alert>',
    states: [
      { name: '提示与成功', html: '<div class="variant-stack"><koma-alert heading="一条说明">普通提示使用 status 语义。</koma-alert><koma-alert variant="success" heading="本地示例已更新">成功状态仍然解释发生了什么。</koma-alert></div>', note: '成功状态用于已发生的事，不用来伪造远程任务结果。' },
      { name: '警告与错误', html: '<div class="variant-stack"><koma-alert variant="warning" heading="请检查输入" dismissible>这条说明可以关闭。</koma-alert><koma-alert variant="danger" heading="未能提交">保留当前输入，修正问题后再继续。</koma-alert></div>', note: '重要问题使用 alert 语义，不移动当前焦点。' },
    ], api: [['variant', 'info / success / warning / danger'], ['heading · 默认插槽', '短标题与具体说明'], ['dismissible', '显示可访问的关闭按钮'], ['show() · dismiss()', '控制显示；dismiss 事件通知调用方']],
  },
  {
    id: 'card', name: 'Card', title: '把内容组织好，不制造假按钮', category: 'display',
    description: '纸面分层、虚线页脚与内含控件的焦点边界；容器本身不弹跳。',
    preview: '<koma-card><div slot="header" class="mini-card-head"><koma-avatar name="林可" size="sm"></koma-avatar><strong>分镜练习</strong><koma-badge variant="accent">制作中</koma-badge></div><p class="mini-card-copy">让一个日常动作，拥有更清楚的节奏。</p><span slot="footer" class="mini-card-meta">12 个关键帧 · 本地示例</span></koma-card>',
    initial: 'header / 默认内容 / footer', keywords: '卡片 容器 内容 card surface',
    code: '<koma-card variant="elevated">\n  <h3 slot="header">分镜练习</h3>\n  <p>这里放真实的项目内容。</p>\n  <span slot="footer">12 个关键帧</span>\n</koma-card>',
    states: [
      { name: '边框与层次', html: '<div class="variant-stack"><koma-card><strong slot="header">Outlined</strong><p>清晰边界，适合内容列表。</p></koma-card><koma-card variant="elevated"><strong slot="header">Elevated</strong><p>轻微硬阴影，强调一层关系。</p></koma-card></div>', note: '卡片默认不是按钮；需要导航时，在内容中使用真正的链接。' },
    ], api: [['variant', 'outlined（默认）/ elevated'], ['slot="header"', '标题区域，为空时不占空间'], ['默认插槽 · slot="footer"', '正文与可选页脚']],
  },
  {
    id: 'skeleton', name: 'Skeleton', title: '布局先到位，内容稍后抵达', category: 'feedback',
    description: '淡排线纸纹与自然长短行；扫光需显式开启，不制造假进度。',
    preview: '<div class="skeleton-preview"><koma-skeleton variant="avatar" label="头像占位"></koma-skeleton><koma-skeleton lines="3" label="文字内容占位"></koma-skeleton></div>',
    initial: '仅占位样式，不模拟真实请求', keywords: '骨架屏 占位 加载 skeleton placeholder',
    code: '<koma-skeleton variant="text" lines="3" label="正在加载项目说明"></koma-skeleton>\n<!-- 准备好真实内容后，由调用方替换占位。animated 为可选动效。 -->',
    states: [
      { name: '文字与卡片', html: '<div class="variant-stack"><koma-skeleton lines="3" label="文字占位"></koma-skeleton><koma-skeleton variant="card" label="卡片占位"></koma-skeleton></div>', note: '不制造假的加载完成事件。占位的消失由真实内容是否准备好决定。' },
      { name: '可选动态', html: '<koma-skeleton lines="4" animated label="动态占位样式演示"></koma-skeleton>', note: 'animated 显式开启，仍尊重全局和系统的减少动态效果。' },
    ], api: [['variant', 'text / card / avatar'], ['lines', '文字占位行数，默认 3'], ['animated', '显式开启动态效果'], ['label', '屏幕阅读器说明']],
  },
  {
    id: 'breadcrumb', name: 'Breadcrumb', title: '你在哪里，路径说清楚', category: 'navigation',
    description: '悬停与聚焦轻描链接下划线；真实导航和当前位置保持清楚。',
    preview: `<koma-breadcrumb label="演示位置"><a href="${exampleHref('workspace', 'breadcrumb')}">工作台</a><a href="${exampleHref('projects', 'breadcrumb')}">项目</a><span aria-current="page">分镜练习</span></koma-breadcrumb>`,
    initial: '工作台与项目分别打开对应页面，不再跳到首页或表单', keywords: '面包屑 路径 位置 导航 breadcrumb',
    code: `<koma-breadcrumb label="当前位置">\n  <a href="${exampleHref('workspace', 'breadcrumb')}">工作台</a>\n  <a href="${exampleHref('projects', 'breadcrumb')}">项目</a>\n  <span aria-current="page">分镜练习</span>\n</koma-breadcrumb>`,
    states: [
      { name: '路径层级', html: `<koma-breadcrumb label="项目位置"><a href="${exampleHref('workspace', 'breadcrumb')}">工作台</a><a href="${exampleHref('projects', 'breadcrumb')}">项目</a><span aria-current="page">分镜练习</span></koma-breadcrumb>`, note: '原生链接分别进入工作台与项目目录；项目说明页继续提供同一层级的面包屑，浏览器前进和后退保持有效。' },
    ], api: [['label', '导航区域名称，默认当前位置'], ['直接子元素', '原生链接与当前项；支持动态更新'], ['aria-current="page"', '由调用方标识真正的当前位置']],
  },
  {
    id: 'pagination', name: 'Pagination', title: '页码有边界，键盘有去处', category: 'navigation',
    description: '当前页像一枚墨色票签，按翻页方向落定；边界与焦点保持明确。',
    preview: '<koma-pagination id="demo-pagination" total="96" page-size="10" page="1"></koma-pagination>',
    initial: '第 1 页 · 96 条示例数据', keywords: '分页 页码 翻页 pagination',
    code: '<koma-pagination id="pages" total="96" page-size="10" page="1"></koma-pagination>\n<script type="module">\n  document.querySelector(\'#pages\').addEventListener(\'change\', event => {\n    console.log(event.detail); // { page, pageSize, total }\n  });\n</script>',
    states: [
      { name: '较多页码', html: '<koma-pagination total="240" page-size="10" page="8"></koma-pagination>', note: '页码数量保持有界，省略号不是不可用的假按钮。' },
      { name: '边界', html: '<div class="variant-stack"><koma-pagination total="5" page-size="10"></koma-pagination><koma-pagination total="0"></koma-pagination></div>', note: '总条目或每页数量变化时，当前页自动落入有效范围。' },
    ], api: [['total', '条目总数，不是页数'], ['page-size · .pageSize', '每页条数，默认 10'], ['page · .page', '当前页，起点为 1；赋值静默'], ['change', '用户翻页时带 page / pageSize / total']],
  },
  ...foundationExamples,
  ...dateFileExamples,
  ...formExamples,
  ...menuExamples,
  ...dataExamples,
  ...stateExamples,
  ...overlayExamples,
];
