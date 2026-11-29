# Changelog

本文件记录公共行为与升级影响。版本为本地开发版本；未执行发布或创建标签。

## 0.3.0 — Unreleased

### Added

- 基础排版、图标、真实链接、分隔线、行内间距、Flex 与响应式 Grid。
- 保留原生分段编辑与校验的纸面日期/时间弹层；六周日历与独立时间草稿、秒/毫秒精度、跨午夜范围；具有真实 multipart File 数据的本地文件选择。
- 基于真实 light-DOM form 的 Form 增强、FormItem、Label 与可选错误汇总。
- 具备键盘导航的 Menu/Dropdown；原生 Table、真实 slotted List 和键盘 Tree。
- 可移除分类 Tag、内容 Image、诚实的 Loading/Empty；逻辑方向 Drawer 与可取消 Popconfirm。
- 独立 tokens.css、作用域明暗主题、间距/字体/层级/动效 token 及 CSS 入口导出。
- 查询、筛选、分页、表格、详情、编辑与提交反馈的本地工作台；Gallery 状态/API 和工程边界说明。
- 自动可访问性检查、主题/小屏视觉基准、渐进增强客户端注册测试与 CI 质量入口。

### Changed

- 组件共享动效策略和取消生命周期，不再共享一套按压粒子外观。
- Slider 快速释放只收短附着于轨道的尾迹，不生成脱离滑块的短弧光。
- 帮助/错误、焦点、原生选择器与静态纸面层次进一步统一；数据与语义状态立即生效。
- 新增基础组件采用各自的纸墨材质与动作：图标描线、布局位置过渡、命令墨标、树分支、文件纸袋、标签纸签和决策浮层；支持动效中断与系统减动。
- 普通 Table 默认固定列布局并换行，三列示例及原生详情操作适配卡片；显式宽表保留真正横向滚动。用户排序同步更新行序后播放装饰。
- Gallery 同页链接会显示被筛选的目标；从状态弹窗跳出时先关闭弹窗并聚焦目的地，保留取消、修饰键和新窗口的原生导航。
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
