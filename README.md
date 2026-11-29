# KOMA

原创、框架无关的 TypeScript Web Components。纸白、墨黑与酸橙绿；共享状态与动效策略，各控件保留自己的交互语言。当前本地版本为 **0.3.0**，未在本次工作中发布、打标签或提交 Git。

完整性按两条真实链路验收，而不是按组件数量：

- **输入 → 校验 → 提交 → 反馈**：原生表单所有权、约束校验、真实 `FormData`、取消、重置和本页结果。
- **查询 → 列表 → 详情 → 编辑**：关键词/状态查询、客户端分页、卡片/表格视图、模态详情、原生表单编辑和更新后的焦点。

## 开发与构建

开发环境使用 Node.js **22.12+**（自动可访问性检查依赖的要求）和 npm。

```sh
npm ci
npm run dev
npm run check
npm run build
```

`dist/` 是独立 ES 模块、`.d.ts`、声明映射、源码映射与 `tokens.css`；`site/` 是 Gallery 生产站点。组件无运行时包依赖，Playwright、axe、TypeScript、Vite 和 esbuild 仅用于开发。

组件库以标准 ES 模块导入。Vite 等支持 npm 包解析的应用可安装已发布的包后按需引入一个组件和主题：

```sh
npm install @koma-ui/core
```

```html
<script type="module">
  import '@koma-ui/core/components/button';
  import '@koma-ui/core/tokens.css';
</script>
<koma-button>开始</koma-button>
```

**该包目前尚未发布到 npm**：上面的安装命令要等实际发布后才可用。现在可先 `npm run build:library` 并把本地项目作为 `file:` 依赖安装。每个 `@koma-ui/core/components/<name>` 入口只注册对应组件；默认入口 `@koma-ui/core` 注册全部组件。若不用能解析 npm 包的构建工具，需通过 HTTP 提供构建后的 ESM/CSS；目前没有公开 CDN 地址。

## 基础能力与语义边界

| 类别 | 已提供的基础能力 |
| --- | --- |
| 通用基础 | Button、Icon、Typography |
| 布局容器 | Divider、Space、Flex、Grid |
| 导航 | Link、Menu、Dropdown、Tabs、Breadcrumb、Pagination |
| 数据输入 | Form、FormItem、Label、Input、Textarea、Number Input、Checkbox、Radio、Switch、Select、Slider、Rating、Date Picker、Time Picker、Upload（本地文件选择） |
| 数据展示 | Card、List、Table、Tree、Accordion、Avatar、Badge、Tag、Image |
| 状态反馈 | Alert、Toast、Progress、Loading、Skeleton、Empty |
| 浮层交互 | Dialog、Drawer、Popover、Tooltip、Popconfirm |

目录按主要功能用途划分，每个组件只有一个主分类；抽象层级、业务领域和平台不混入主分类。Gallery 的全部组件使用同一网格，按上述分类顺序排列并连续编号；Button、Switch 和 Slider 保留原有演示，不再单独占用展示分区。

不重复实现同义能力：Number Input 对应 InputNumber，Rating 对应 Rate，Accordion 对应 Collapse；Dialog/Modal、Toast/Message 各只有一个实现。Badge 是短状态标记；Tag 是分类/筛选标签，可有明确的移除按钮。Popover 容纳自由内容，Dropdown 组织菜单，Popconfirm 只请求确认意图，不执行业务。

增强项不是基础覆盖承诺：未提供 Cascader、TreeSelect、Transfer、日期区间、可编辑 DataGrid、VirtualList、富文本、图表等。Table/Tree 为**非虚拟化**结构，调用方应对大数据分页或按需加载；不能把一次性渲染所有记录当作性能保证。

所有组件的属性、公开部件、状态与可复制用法在 Gallery 的「状态与用法」中列出。数据驱动示例会真实设置属性，示例脚本不靠插入 HTML 字符串执行。

每个组件的「代码」窗口提供两种形式，复制按钮始终复制当前所选形式：

- **导入组件库**：短 HTML 片段，只导入当前组件入口和 tokens，再附最小示例标签。粘贴到支持 npm 包解析的项目 HTML 入口；需先安装组件包。
- **完整源代码**：从真实组件源码生成未压缩实现，连同必要依赖、样式、tokens 和示例初始化内嵌到单个 HTML；保存为 `.html` 即可离线直接打开，不需安装组件库或额外打包。业务链接和表单提交地址仍需替换为自己的地址。

`npm run build` 会同步生成 `site/source-examples/` 下全部组件的独立源码示例；源码窗口按需加载，不把所有完整实现塞进首页脚本。

Icon、Space、Breadcrumb、Link、Menu / Dropdown 的导航示例打开独立的 `examples.html?view=...` 页面：工作台、项目目录、分镜练习说明或使用指南。它们不再用无关页段冒充目的地；页面提供同一套层级导航、原生浏览器前进 / 后退及返回来源组件的链接。这些页面是只读示例，与组合工作台的临时编辑数据分开。生产构建包含组件总览和示例页面两个入口。

默认水平书写布局中，Grid 的完整动效同步过渡真实卡片位置、宽高与容器高度，不用 scale 拉伸文字；中途切换列数从当前画面接续。节点、原生焦点与消费者行内样式保留，结束或取消后由原生 Grid 接管。子项超过 24 个时直接重排；轻柔模式只保留小幅位移，关闭动效或系统减动时立即到位。

## 一致的数据与状态契约

- HTML `value` / `checked` 属性给出声明式初始值和重置默认值；显式修改这些属性会按各组件 API 同步。`.value` / `.checked` 读写当前状态，不改写重置默认值。
- `.value` 等代码赋值保持静默。用户编辑转发对应的 `input` / `change`，不以动画结束为时机，也不重复派发原生事件。
- 字符串、数字、布尔和文件保持各自的原生类型：Number Input 的空值为 `null`，Rating 的未评分为 `0`，Upload 的文件为实际 `File` 对象。
- Tree 的 `value` 属性仅为初始选择；`.value`、`.items`、`.expanded` 管理实时状态。Table 的 `.columns`、`.rows`、`.sort` 是属性，不使用 JSON HTML 属性代替。
- 「受控」由调用方监听事件并回写属性实现；「非受控」读取控件内部当前状态。库不引入另一套框架状态存储。
- 状态按适用范围提供。原生文本编辑保留选区、组合输入、只读与约束校验；静态展示组件不会伪装成按钮或自动加载任务。
- 默认插槽和命名插槽使用真实消费者节点。Table 的 `render(value, row, index)` 可返回 `Node | string | number | null`；默认值作为纯文本处理，不解析用户 HTML。

### 原生表单是权威

```html
<koma-form id="editor" error-summary>
  <form id="project-form">
    <koma-input name="title" label="项目名称" required maxlength="40"></koma-input>
    <koma-date-picker name="date" label="计划日期"></koma-date-picker>
    <koma-upload name="files" label="附件" multiple></koma-upload>
    <koma-button type="submit">提交</koma-button>
    <koma-button type="reset" variant="secondary">重置</koma-button>
  </form>
</koma-form>
<script type="module">
  const editor = document.querySelector('#editor');
  editor.nativeForm.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(editor.nativeForm, event.submitter);
    // 在这里提交真实数据；只有实际成功后才显示成功反馈。
    console.log([...data]);
  });
</script>
```

`koma-form` 必须包含一个**直接的 light-DOM 原生 form 子节点**。它不把表单移入 Shadow DOM、不伪造 submit、不接管网络请求。`nativeForm` 返回该原生表单；`checkValidity()`、`reportValidity()`、`requestSubmit(submitter?)`、`reset()` 委托原生方法，保留取消机制。没有原生 form 时，调用这些方法会抛出 `InvalidStateError`。

字段通过 `ElementInternals` 加入外层原生表单，支持 `required`、`disabled fieldset`、FormData 和 reset。未选中的开关/复选框、禁用字段不提交。表单字段可以叫 `reset` 或 `elements`，但调用原生方法时应使用原型，避免命名遮蔽：

```js
HTMLFormElement.prototype.reset.call(form);
HTMLFormElement.prototype.requestSubmit.call(form);
```

FormItem 和 Label 的 `for` 关联目标必须在同一 DOM 根中；自动动态发现只观察局部父容器，不观察整个 document。KOMA 控件已有内部标签，通常直接使用自己的 `label/helper/error`；FormItem 的显式元数据可暂时镜像并在断开/改目标时恢复。独立 Label 的 `required` 只显示提示，不替字段设置必填。原生字段上的 FormItem `error` 提供说明与 `aria-invalid`，业务方仍须用原生 `setCustomValidity()` 管理业务错误；KOMA 字段复用其自身 `error` 校验机制。

日期和时间保留实际 `input[type=date|time]` 的本地化分段编辑，并提供自绘纸面弹层：Date 是可键盘导航的六周日历，Time 是带独立草稿的 24 小时时分列，按需显示秒和 000–999 毫秒输入。F4 / Alt+↓ 打开，Escape 只取消当前面板；外部点击不抢回焦点。日期选中立即提交，时间点击「应用」才提交；取消、相同值、程序赋值和重置静默。原生 min/max/step 决定可选值，清空仍允许触发 required 错误，毫秒和跨午夜范围不被截断；值为 ISO 日期或本地时间字符串，不转换时区。面板通过 `picker-trigger` / `picker-panel` parts 定制。文件选择对话框仍由操作系统提供；Upload 仅选择文件，`.files` 是实际 `File` 的只读数组快照，`clear()` 和 reset 静默清空，多文件以同一字段名进入 FormData。`accept` 不是安全检查，服务端仍需校验文件内容、类型和大小。

### 数据与真实操作节点

页面先提供真实结果容器：

```html
<koma-table id="projects" label="项目"></koma-table>
<output id="selected-project" aria-live="polite">尚未选择项目</output>
```

客户端 TypeScript 中设置数据与实际选择行为：

```ts
import type { KomaTable, TableColumn } from '@koma-ui/core';

type Project = { id: string; title: string; frames: number };
const table = document.querySelector<KomaTable<Project>>('#projects')!;
const selection = document.querySelector<HTMLOutputElement>('#selected-project')!;
const columns: TableColumn<Project>[] = [
  { key: 'title', label: '项目', sortable: true },
  { key: 'frames', label: '关键帧', sortable: true, align: 'end' },
  { key: 'id', label: '操作', render: (_value, row) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `选择 ${row.title}`;
    button.addEventListener('click', () => {
      selection.textContent = `当前选择：${row.title}（${row.id}）`;
    });
    return button;
  } },
];
table.columns = columns;
table.rows = [{ id: 'motion', title: '动作研究', frames: 24 }];
```

示例执行明确的本地选择；完整的详情/编辑链路见 Gallery 工作台。`rowKey` 默认 `id`，行键和列键应唯一且稳定。排序不原地改变输入数组；纯排序保留已生成的真实单元格节点。显式设置 `.rows` 或 `.columns` 会重新计算渲染器，渲染器应返回新的节点，或由调用方按键管理节点缓存。

默认表格按内容分配列宽，数字使用等宽数字并保持紧凑；排序标与标题文字同行，长标题可按词换行。三列 Gallery 示例无需横滚，展开详情不挤动其他列；真正的宽表可通过 `::part(table)` 显式设置 `min-inline-size`，在具名、可聚焦区域横向滚动。用户排序先更新真实行序，再播放墨标与行位过渡；代码设置 `.sort` 静默。列表、表格和树有明确空态。`loading` 只表达调用方传入的状态，不启动请求、不估算进度。Menu 保留原生按钮/链接；导航是否发生由真实 href 和消费者的 `preventDefault()` 决定。

## 设计 Tokens 与样式覆盖

先引入 `tokens.css`，再放业务覆盖。该文件位于低优先级 `koma.tokens` CSS layer，不包含全站 reset。

```html
<div data-koma-theme="dark" style="--koma-accent:#a9d5ff;--koma-accent-ink:#202820">
  <koma-button>局部品牌主题</koma-button>
</div>
```

- `data-koma-theme="light|dark"` 支持作用域主题；根未指定时遵循系统明暗偏好。
- 色彩：`--koma-ink/paper/muted/border/accent/accent-ink`，以及 `--koma-danger/success/warning/info`。覆盖强调色时同时检查文字对比度。
- 字体与尺寸：`--koma-font-family`、`--koma-font-size`、`--koma-control-height`、`--koma-radius`；值控件按适用范围支持 `size="sm|md|lg"`。
- 间距：`--koma-space-1/2/3/4/5/6/8/10/12` 对应 4/8/12/16/20/24/32/40/48px。Space/Flex/Grid 的 xs/sm/md/lg/xl 分别映射到 1/2/4/6/8。
- 阴影与层级：`--koma-shadow-sm/md`、`--koma-layer-tooltip/toast/skip`。原生 dialog/popover 进入浏览器 top layer，不靠把普通 z-index 调大来覆盖模态。
- 动效：`--koma-duration-fast/normal/slow`、`--koma-ease-standard`、`--koma-motion-rate`。组件编排可有自己的时序，速率与取消策略共享。

Shadow DOM 隔离组件内部规则，业务 CSS 使用公开 CSS 变量、插槽和 `::part`。例如 `koma-input::part(field)`、`koma-table::part(region)`；不要依赖私有 class 名。所有部件以 Gallery API 为准。

逻辑布局、表格对齐、树的左右键和 Drawer 的 `placement="start|end"` 支持方向继承；Gallery 及整体文案目前面向中文 LTR。日期原生分段显示跟随浏览器，纸历按语言生成公历日期与周起始；面板日期操作提供中文及英文回退，时间面板目前为中文 24 小时制。没有全量翻译字典，也不宣称整库已完成所有 RTL 产品验收。

### 动效与业务状态分离

```js
import { setMotion } from './dist/index.js';
setMotion('subtle'); // full / subtle / off
```

系统减少动态效果优先于库级与组件级设置。关闭时取消实际动画，不等待动画完成才更新状态。Button 的 `done()` 只在调用方确认实际成功后使用；点击本身不等于成功。Progress 只展示调用方提供的进度；Loading 无百分比；Skeleton 的扫光需要显式 `animated`。Gallery 的慢放仅影响展示/状态示例，不改变值、事件或工作台事务。

## 键盘与可访问性

所有操作需要清晰的可访问名称；图标默认装饰，独立图标使用 `label`，可操作图标放入真实按钮。图片用 `alt`；装饰图片用空 alt。错误同时解释原因，不只改变颜色。

- 文本/日期/文件/选择控件保留原生键盘与编辑行为；Radio/Checkbox/Switch 使用真实 input。
- Tabs 使用方向键及 Home/End；Accordion 有明确展开关系且折叠后 hidden/inert。
- Menu/Dropdown 使用菜单键盘行为并跳过禁用项；Tree 的焦点与选择分开。点击文件夹行或按 Enter 会选中并切换展开，点击箭头只展开 / 收起，空格只选中；左右方向键保持常规树导航。
- Dialog/Drawer 使用原生模态、焦点限制和返回；关闭立即生效。Popover/Dropdown/Popconfirm 的 Escape 返回触发器，外部点击保留外部焦点。
- Popconfirm 的 `confirm` 可取消，它不会执行删除等业务；警告/消息的朗读优先级按语义设置。

自动 axe 检查只能发现部分问题，零项违规不等于完整的可访问性合规。真实屏幕阅读器、目标设备和目标语言仍需产品验收。

## SSR 与框架接入

注册入口依赖 `HTMLElement`、`document` 和 `matchMedia`，是**浏览器入口，不是 Node SSR 渲染器**。不要在服务器顶层直接导入。类型可用 `import type`；主题 CSS 可在服务端引入，服务端可输出标签和 light-DOM 内容；在客户端挂载阶段动态注册：

```js
if (typeof window !== 'undefined') {
  await import('./dist/index.js');
}
```

关键表单需要在无脚本/注册前可用时，保留真实原生 HTML 控件作为渐进增强内容，而不是期待未注册的 `<koma-input>` 已拥有内部输入框。`tests/ssr-fixture.html` 演示原生 form 和 slotted 内容在注册前可用、注册后不丢失草稿及监听器。此策略不冒充服务端 Shadow DOM 渲染或特定框架 hydration 支持。

Vue 将 `koma-*` 配入 `compilerOptions.isCustomElement`。React 等框架按其自定义元素支持传属性，复杂数组/对象使用 DOM 属性，并使用 `addEventListener` 监听事件；旧框架版本可通过 ref。库没有框架运行时依赖。

## 质量检查与支持范围

```sh
npm run check
npm run build
npm run test:interaction
npm run test:a11y
npm run test:visual
npm pack --dry-run
```

Playwright 默认使用已安装的 Chromium。没有 Playwright 浏览器而本机有 Chrome 时，可设置 `KOMA_BROWSER_CHANNEL=chrome`；PowerShell 使用 `$env:KOMA_BROWSER_CHANNEL = 'chrome'`。测试服务自动运行于本地端口 4173。

视觉基准面向 Windows + Chrome：明暗主题下的 390/1100px 组件材料表、390/1440px 真实 Gallery 三列表格和网页外观下拉菜单，以及 390/1100px 打开的日期、时间、Drawer 和 Popconfirm 纸面。弹层快照固定测试时钟，交互测试仍验证运行时本地日期。只有有意改变外观并人工审阅差异后才运行 `npm run test:visual -- --update-snapshots`；随后不更新基准再比较一次，CI 不自动重写。跨平台须单独审核，不能把字体差异误认为已验证。

CI 配置运行类型检查、生产构建、交互/a11y/视觉测试与打包预检，并在失败时上传报告。配置存在不代表远程 CI 已运行。组件要求现代浏览器的 Custom Elements、Shadow DOM、ElementInternals、native dialog/popover 和 Web Animations；Select 的 base-select 样式仅渐进增强，不支持时保留系统选择器。不提供有损 DOM 或表单 polyfill。

当前实际浏览器结论应以本次命令与人工结果为准。未运行的 Safari、Firefox、真机、屏幕阅读器不记作通过；没有虚拟化、大数据帧率或全语言覆盖的未经测量承诺。

## 版本、废弃与升级

变更见 [CHANGELOG.md](./CHANGELOG.md)。0.x 阶段的新公共能力和不兼容修改使用次版本，兼容修复使用补丁版本。版本号不是发布状态；本地修改不会自动 npm publish、创建 Git tag 或提交用户代码。

公开属性、方法、事件 detail、插槽、parts 和 tokens 的不兼容调整必须附迁移说明。已发布接口在废弃时先给替代方式与目标移除版本，类型可标记 `@deprecated`；不使用静默无效别名掩盖破坏性变化。未发布实验版的清理单独记录。

从本地 0.2 升到 0.3：现有组件标签保持不变；可选增加 tokens.css、原生 Form 增强器、数据组件。旧实验性的通用 `feedback` / `EffectKind` 不再从入口导出，改用组件自己的状态/事件或显式 `done()`，不要保留一套全局粒子调用。Date/Time/Upload 不替应用处理网络、时区或服务端验证。
