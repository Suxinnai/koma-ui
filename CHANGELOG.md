# Changelog

本文件记录公共行为与升级影响。

## 0.3.1 — 2026-11-30

- 为 KOMA UI 添加 MIT 许可证，并将许可证正文与标识纳入 npm 包。

## 0.3.0 — 2026-11-29

### Added

- 基础排版、图标、真实链接、分隔线、行内间距、Flex 与响应式 Grid。
- 保留原生分段编辑与校验的纸面日期/时间弹层；六周日历与独立时间草稿、秒/毫秒精度、跨午夜范围；具有真实 multipart File 数据的本地文件选择。
- 基于真实 light-DOM form 的 Form 增强、FormItem、Label 与可选错误汇总。
- 具备键盘导航的 Menu/Dropdown；原生 Table、真实 slotted List 和键盘 Tree。
- 可移除分类 Tag、内容 Image、诚实的 Loading/Empty；逻辑方向 Drawer 与可取消 Popconfirm。
- 独立 tokens.css、作用域明暗主题、间距/字体/层级/动效 token 及 CSS 入口导出。
- 查询、筛选、分页、表格、详情、编辑与提交反馈的本地工作台；Gallery 状态/API 和工程边界说明。
- 自动可访问性检查、主题/小屏视觉基准、渐进增强客户端注册测试与 CI 质量入口。
- 每个组件的代码窗口提供短小的按需 npm 导入片段与完整源代码两种形式；完整源码包含真实实现、依赖与样式，可保存为单个 HTML 离线运行，并保留复制失败时的手动选择与加载失败重试。
- 提供 React 19 与 Vue 3 的类型入口和集成示例，以及基于 MyGo WebView 的离线桌面 Gallery 示例。

### Changed

- 组件共享动效策略和取消生命周期，不再共享一套按压粒子外观。
- Slider 快速释放只收短附着于轨道的尾迹，不生成脱离滑块的短弧光。
- 帮助/错误、焦点、原生选择器与静态纸面层次进一步统一；数据与语义状态立即生效。
- 新增基础组件采用各自的纸墨材质与动作：图标描线、布局位置过渡、命令墨标、树分支、文件纸袋、标签纸签和决策浮层；支持动效中断与系统减动。
- 普通 Table 按内容分配列宽，数字紧凑对齐，排序标与可换行标题并排；三列示例适配卡片，展开详情保持列宽，显式宽表保留真正横向滚动。用户排序同步更新行序后播放装饰。
- Gallery 的 Icon、Space、Breadcrumb、Link、Menu / Dropdown 改为独立且内容相符的导航示例页，保留浏览器历史、新窗口和消费者取消行为。同页链接仍会显示被筛选的目标；从状态弹窗跳向同页其他区域时先关闭弹窗并聚焦目的地。
  Typography 明示真实标题标签；Flex 默认横排；Grid 用六项内容对比三列两行 / 两列三行，真实位置、尺寸与容器高度同步过渡，连续切换从当前画面接续且不缩放文字；Gallery 百分比 Slider 的步进统一为 1%。
- Tree 扩大文件夹箭头命中区，点击文件夹行或按 Enter 可选中并切换展开；箭头只展开 / 收起，空格只选中，状态与焦点在事件和动效前同步更新。
- Gallery 与能力目录按主要用途分为通用基础、布局容器、导航、数据输入、数据展示、状态反馈、浮层交互七类，每个组件只归一类。Link 归导航、Empty 与 Skeleton 归状态反馈、Accordion 归数据展示、Tooltip 归浮层交互；全部 48 个组件合并为同一分类网格并连续编号，避免筛选后 Button 等动效示例单独占行。
- Gallery 的外观、动效、密度和演示速度补齐与组件一致的纸面下拉面板、主题选中态与勾线，不再只处理收起态；保留原生选择、键盘和 change 行为，不支持 base-select 的浏览器仍使用系统菜单。
- 版本由本地 0.2.0 进到 0.3.0，以反映新公共能力和实验接口清理。

### Removed / migration

- 移除未发布实验版的通用 `feedback` / `EffectKind` 入口导出。旧导入应删除；用具体组件的正常属性/事件控制状态，只在实际成功时显式调用 Button.done()。不提供无效兼容别名。
- 没有另造 Modal、Message、InputNumber、Rate、Collapse 标签别名；分别使用 Dialog、Toast、Number Input、Rating、Accordion。

### Boundaries

- Upload 不发送网络请求，accept 不替代服务端文件校验。
- Table/Tree 不虚拟化，不代表 DataGrid/TreeSelect；调用方管理大数据分页或按需加载。
- 注册入口是浏览器模块，SSR 使用客户端动态注册与原生 HTML 回退；不声称 Node 可直接执行 DOM 组件或已支持服务端 Shadow DOM hydration。
- 自动检查与 CI 配置不能替代未执行的浏览器、真机和屏幕阅读器验收。

## 0.2.0 — Local experimental baseline

- 独立 TypeScript Web Components 包与 Gallery。
- 原生表单输入/选择、导航、反馈、展示和浮层；真实 FormData、约束校验、重置与焦点恢复。
- 明暗外观、全量/轻柔/关闭动效、系统减动优先和真实本地项目演示。
