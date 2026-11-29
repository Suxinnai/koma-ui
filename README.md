# KOMA UI

**Framework-independent TypeScript Web Components with an interactive component gallery.**

[English](#english) · [简体中文](#简体中文)

![KOMA UI Gallery preview / KOMA UI 组件库预览](./docs/images/gallery-preview.png)

## English

### Overview

KOMA UI is an original, framework-independent library of native Web Components and a runnable gallery. It uses a paper, ink, and lime visual language while preserving browser-native controls, forms, events, and focus behavior.

- **48 components** across seven functional categories, with **108 interactive state examples**.
- Shadow DOM styling, design tokens, light/dark themes, and full/subtle/off motion settings.
- Native form participation, validation, `FormData`, reset, keyboard interaction, and accessible state.
- Two copyable examples per component: a short package import snippet and a self-contained HTML source document.

### Quick start

Requirements: Node.js **22.12+** and npm.

```sh
git clone https://github.com/Suxinnai/koma-ui.git
cd koma-ui
npm ci
npm run dev
```

### Use a component

The package is **not published to npm yet**. After publication, install it in a Vite or other npm-aware application:

```sh
npm install @koma-ui/core
```

Import only the component you use, plus the theme tokens:

```html
<script type="module">
  import '@koma-ui/core/components/button';
  import '@koma-ui/core/tokens.css';
</script>

<koma-button variant="primary">Save</koma-button>
```

The default `@koma-ui/core` entry registers every component. Package imports require an application bundler; plain HTML without a bundler must serve built ESM and CSS files over HTTP. No public CDN URL is configured.

### Gallery code examples

Each component provides two forms:

- **Library import:** a short snippet with that component's entry point, tokens, and a minimal example element. It expects the package to be installed in the consuming app.
- **Complete source:** an unminified, single HTML file containing the real implementation, required dependencies, styles, tokens, and example initialization. It can be saved and opened offline. Replace example business links or submission addresses as needed.

### Build and test

```sh
npm run check
npm run build
npm run test:interaction
npm run test:a11y
npm run test:visual
```

`npm run build` creates the distributable library in `dist/` and the multi-page Gallery in `site/`, including generated standalone examples under `site/source-examples/`.

### Deploy the Gallery with Vercel

Import this repository in Vercel and use the repository root. The checked-in `vercel.json` configures `npm run build` and the `site` output directory. The Gallery is separate from the npm package; deploying the website does not publish the package.

### Compatibility and scope

The library targets modern browsers with Custom Elements, Shadow DOM, `ElementInternals`, native dialog/popover, and Web Animations support. No lossy form or DOM polyfills are included. Table and Tree are not virtualized; Upload selects local files but does not upload them. The component registry is client-side, not an SSR renderer.

The package is currently version **0.3.0**, unreleased. **No license file is provided**; public repository visibility alone does not grant permission to reuse or redistribute the code.

## 简体中文

### 项目简介

KOMA UI 是一套原创、框架无关的原生 Web Components 组件库与可运行的 Gallery。视觉语言采用纸白、墨黑与青柠绿，同时保留浏览器原生控件、表单、事件和焦点行为。

- **48 个组件**，覆盖七个功能分类，并提供 **108 个可交互状态示例**。
- Shadow DOM 样式隔离、设计 tokens、明暗主题，以及完整 / 轻柔 / 关闭三档动效。
- 参与原生表单校验、`FormData` 和重置；支持键盘操作与无障碍状态。
- 每个组件提供两种可复制代码：精简组件库导入片段与单文件完整源码。

### 快速开始

开发环境：Node.js **22.12+** 和 npm。

```sh
git clone https://github.com/Suxinnai/koma-ui.git
cd koma-ui
npm ci
npm run dev
```

### 使用组件

组件包**尚未发布到 npm**。正式发布后，可在 Vite 等支持 npm 包解析的应用中安装：

```sh
npm install @koma-ui/core
```

只导入所需组件和主题 tokens：

```html
<script type="module">
  import '@koma-ui/core/components/button';
  import '@koma-ui/core/tokens.css';
</script>

<koma-button variant="primary">保存</koma-button>
```

默认入口 `@koma-ui/core` 会注册全部组件。包名导入需要应用构建工具；不使用构建工具的原生 HTML 页面，必须通过 HTTP 提供构建后的 ESM 和 CSS。目前没有配置公开 CDN 地址。

### Gallery 代码示例

每个组件都提供两种形式：

- **导入组件库**：精简代码，只包含该组件的入口、tokens 和一个最小示例标签。消费项目需要先安装组件包。
- **完整源代码**：未压缩的单文件 HTML，包含真实实现、必要依赖、样式、tokens 和示例初始化；保存后可离线打开。业务链接或表单提交地址按需替换。

### 构建与测试

```sh
npm run check
npm run build
npm run test:interaction
npm run test:a11y
npm run test:visual
```

`npm run build` 会在 `dist/` 生成组件库，在 `site/` 生成多页面 Gallery，并输出 `site/source-examples/` 下的独立源码示例。

### 使用 Vercel 部署 Gallery

在 Vercel 中导入本仓库并将项目根目录设为仓库根目录。仓库中的 `vercel.json` 已配置 `npm run build` 和 `site` 输出目录。网站 Gallery 与 npm 组件包相互独立；部署网站不会自动发布 npm 包。

### 浏览器与能力边界

组件面向支持 Custom Elements、Shadow DOM、`ElementInternals`、原生 dialog/popover 和 Web Animations 的现代浏览器；不提供有损表单或 DOM polyfill。Table 与 Tree 不做虚拟化；Upload 只在本地选择文件，不负责上传。组件注册在客户端进行，不是 SSR 渲染器。

当前本地版本为 **0.3.0**，尚未发布。**仓库暂未提供许可证文件**；仓库公开不等于授予代码复用或再分发许可。
