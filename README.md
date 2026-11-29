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

To install a registry release in your project:

```sh
npm install @koma-ui/core
```

To use a local checkout in another project, build a tarball from this repository:

```sh
npm ci
npm pack
```

The `prepack` hook builds the library and produces `koma-ui-core-0.3.0.tgz` in the repository root. In the consuming project's directory, install that tarball using its **absolute path** (replace the example path with your own; Windows paths such as `C:/projects/koma-ui/koma-ui-core-0.3.0.tgz` also work):

```sh
npm install /absolute/path/to/koma-ui/koma-ui-core-0.3.0.tgz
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

### React 19+

React **19 or later** supports these native custom elements directly; no React runtime wrapper is required. This is not a React 18 attribute-based integration. Register the elements before rendering, import the tokens, and load the optional JSX type declarations with a type-only import:

```tsx
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@koma-ui/core';
import '@koma-ui/core/tokens.css';
import type {} from '@koma-ui/core/react';

const rows = [{ id: 1, name: 'Ada' }];
const columns = [{
  key: 'name', label: 'Name', sortable: true,
  render: (value: unknown) => String(value),
}];

function App() {
  const [name, setName] = useState('');
  return <>
    <koma-input
      label="Name"
      value={name}
      oninput={event => setName(event.detail.value)}
      onchange={event => console.log(event.detail.value)}
    />
    <koma-table
      rows={rows}
      columns={columns}
      onsort={event => console.log(event.detail.key, event.detail.direction)}
    />
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
```

Use lowercase `oninput`, `onchange`, and `onsort` to listen to the actual `CustomEvent`s and read `event.detail`, not React synthetic-event assumptions. React 19 assigns the existing `rows` and `columns` properties directly, preserving arrays, objects, and renderer functions; do not JSON-stringify them. Renderer functions return DOM nodes, strings, numbers, or `null`, not React elements. The type-only import adds JSX declarations but does not register components. See the runnable [React example](./examples/react).

### Vue 3 + Vite

Tell Vue's template compiler which tags are native custom elements. The configuration helper is safe to import in Node and does not register DOM elements:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { isKomaElement } from '@koma-ui/core/vue';

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: isKomaElement } } })],
});
```

Register components in the browser **before** mounting the app:

```ts
// main.ts
import { createApp } from 'vue';
import '@koma-ui/core';
import '@koma-ui/core/tokens.css';
import App from './App.vue';

createApp(App).mount('#app');
```

```vue
<script setup lang="ts">
import { ref } from 'vue';

const name = ref('');
const rows = [{ id: 1, name: 'Ada' }];
const columns = [{
  key: 'name', label: 'Name', sortable: true,
  render: (value: unknown) => String(value),
}];
function onInput(event: Event) {
  name.value = (event as CustomEvent<{ value: string }>).detail.value;
}
function onSort(event: Event) {
  console.log((event as CustomEvent<{ key: string; direction: string }>).detail);
}
</script>

<template>
  <koma-input label="Name" :value.prop="name" @input="onInput" @change="onInput" />
  <koma-table :rows.prop="rows" :columns.prop="columns" @sort="onSort" />
</template>
```

Use `.prop` for array/object properties so values and renderer functions remain intact. Events expose their payload through `CustomEvent.detail`. These are native elements, not Vue components implementing `modelValue` / `update:modelValue`; do not assume Vue component `v-model` works unchanged. Bind `value` and handle `@input` as shown. See the runnable [Vue example](./examples/vue).

From the repository root, run either source-workspace example after installing dependencies and building the package:

```sh
npm ci
npm run build:library
npm run dev --workspace @koma-ui/example-react
# Or, in place of the React command:
npm run dev --workspace @koma-ui/example-vue
```

### MyGo desktop

Use the same `@koma-ui/core` component and token imports in a MyGo WebView frontend. In an existing MyGo project, include those imports in the frontend bundle that MyGo serves from `frontendDist`. See [MyGo frontend documentation](https://mygo.run/docs/frontend).

The [desktop example](./examples/mygo/main.go) embeds the Gallery, its Examples page, and the HTML source examples in a Go executable. It uses MyGo 0.10.0 and requires Node.js 22.12+, npm, Go 1.27.3+, and the [system WebView](https://mygo.run/docs/getting-started#install).

From the repository root:

```sh
npm ci
npm run build:mygo-frontend
cd examples/mygo
go run .
```

To build a standalone executable for the current platform, run `go build -o bin/ .` from `examples/mygo`. Rebuild the frontend before rebuilding the executable when the Gallery has changed.

### Publish to npm (maintainers)

Publishing still requires an npm account with permission to publish the `@koma-ui` scope. Before any public release, maintainers must confirm scope ownership, package contents, and the intended license; this repository currently has **no license file**. Do not treat these commands or a successful local pack as evidence of publication.

```sh
npm ci
npx playwright install chromium
npm login
npm publish
```

The package is configured for public access. `prepublishOnly` runs `npm run check` and `npm run test:frameworks`; `prepack` builds the distributable library. The maintainer must choose and update the version before a future release; these commands do not bump it automatically.

Alternatively, manually run the **Publish package** GitHub Actions workflow after configuring the repository secret `NPM_TOKEN` with npm publishing permission (including any required 2FA authorization). It uses Node 22.19.0, npm 11.7.0, and `npm publish --provenance` on a GitHub-hosted runner. Token authorization and scope access are still required; GitHub's `id-token: write` permission supplies provenance identity, not npm publishing rights. Pushes do not trigger publication. See [npm provenance requirements](https://docs.npmjs.com/generating-provenance-statements/).

### Gallery code examples

Each component provides two forms:

- **Library import:** a short snippet with that component's entry point, tokens, and a minimal example element. It expects the package to be installed in the consuming app.
- **Complete source:** an unminified, single HTML file containing the real implementation, required dependencies, styles, tokens, and example initialization. It can be saved and opened offline. Replace example business links or submission addresses as needed.

### Build and test

```sh
npm run check
npm run build
npm run test:frameworks
npm run test:interaction
npm run test:a11y
npm run test:visual
```

`npm run build` creates the distributable library in `dist/` and the multi-page Gallery in `site/`, including generated standalone examples under `site/source-examples/`.

### Deploy the Gallery with Vercel

Import this repository in Vercel and use the repository root. The checked-in `vercel.json` configures `npm run build` and the `site` output directory. The Gallery is separate from the npm package; deploying the website does not publish the package.

### Compatibility and scope

The library targets modern browsers with Custom Elements, Shadow DOM, `ElementInternals`, native dialog/popover, and Web Animations support. No lossy form or DOM polyfills are included. Table and Tree are not virtualized; Upload selects local files but does not upload them. The component registry is client-side, not an SSR renderer.

**No license file is provided.** Public repository visibility alone does not grant permission to reuse or redistribute the code.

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

从 npm 安装已发布的版本：

```sh
npm install @koma-ui/core
```

如果要在其他项目中使用本地检出的版本，在本仓库打包：

```sh
npm ci
npm pack
```

`prepack` 会构建组件库，并在仓库根目录生成 `koma-ui-core-0.3.0.tgz`。进入消费项目目录，用 tarball 的**绝对路径**安装（请替换为实际路径；Windows 也可使用 `C:/projects/koma-ui/koma-ui-core-0.3.0.tgz` 这样的路径）：

```sh
npm install /absolute/path/to/koma-ui/koma-ui-core-0.3.0.tgz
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

### React 19+

React **19 及以上版本**可直接使用这些原生自定义元素，无需 React 运行时包装组件；这里不是 React 18 的旧属性接入方式。渲染前注册组件、导入 tokens，并通过 type-only import 加载可选的 JSX 类型声明：

```tsx
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@koma-ui/core';
import '@koma-ui/core/tokens.css';
import type {} from '@koma-ui/core/react';

const rows = [{ id: 1, name: 'Ada' }];
const columns = [{
  key: 'name', label: '姓名', sortable: true,
  render: (value: unknown) => String(value),
}];

function App() {
  const [name, setName] = useState('');
  return <>
    <koma-input
      label="姓名"
      value={name}
      oninput={event => setName(event.detail.value)}
      onchange={event => console.log(event.detail.value)}
    />
    <koma-table
      rows={rows}
      columns={columns}
      onsort={event => console.log(event.detail.key, event.detail.direction)}
    />
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
```

使用小写 `oninput`、`onchange`、`onsort` 监听真实的 `CustomEvent`，从 `event.detail` 取值，不要套用 React 合成事件的假设。React 19 会直接设置元素上已有的 `rows`、`columns` 属性，保留数组、对象和渲染函数，不必转成 JSON 字符串。渲染函数返回 DOM 节点、字符串、数字或 `null`，而不是 React 元素。type-only import 仅添加 JSX 类型，不负责注册组件。可运行项目见 [React 示例](./examples/react)。

### Vue 3 + Vite

通过 Vue 模板编译器配置识别原生自定义元素。配置辅助函数可安全地在 Node 环境导入，不会注册 DOM 元素：

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { isKomaElement } from '@koma-ui/core/vue';

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: isKomaElement } } })],
});
```

在浏览器入口中，必须**先注册组件，再挂载应用**：

```ts
// main.ts
import { createApp } from 'vue';
import '@koma-ui/core';
import '@koma-ui/core/tokens.css';
import App from './App.vue';

createApp(App).mount('#app');
```

```vue
<script setup lang="ts">
import { ref } from 'vue';

const name = ref('');
const rows = [{ id: 1, name: 'Ada' }];
const columns = [{
  key: 'name', label: '姓名', sortable: true,
  render: (value: unknown) => String(value),
}];
function onInput(event: Event) {
  name.value = (event as CustomEvent<{ value: string }>).detail.value;
}
function onSort(event: Event) {
  console.log((event as CustomEvent<{ key: string; direction: string }>).detail);
}
</script>

<template>
  <koma-input label="姓名" :value.prop="name" @input="onInput" @change="onInput" />
  <koma-table :rows.prop="rows" :columns.prop="columns" @sort="onSort" />
</template>
```

数组、对象属性显式使用 `.prop`，以保留原始值与渲染函数；事件载荷从 `CustomEvent.detail` 读取。这些是原生元素，不是实现 `modelValue` / `update:modelValue` 的 Vue 组件，不应宣称可原样使用 Vue 组件的 `v-model`；请使用上例的 `value` 绑定和 `@input`。可运行项目见 [Vue 示例](./examples/vue)。

在仓库根目录安装依赖并构建组件库后，可启动任一源码工作区示例：

```sh
npm ci
npm run build:library
npm run dev --workspace @koma-ui/example-react
# 或用以下命令替换 React 启动命令：
npm run dev --workspace @koma-ui/example-vue
```

### MyGo 桌面端

MyGo 的 WebView 前端可直接使用上文的 `@koma-ui/core` 组件和主题入口。在已有 MyGo 项目中，将这些入口打包到 `frontendDist` 指向的前端产物即可。详见 [MyGo 前端文档](https://mygo.run/docs/frontend)。

[桌面示例](./examples/mygo/main.go) 将 Gallery、Examples 页面和完整 HTML 源码示例嵌入 Go 可执行文件。示例使用 MyGo 0.10.0，需要 Node.js 22.12+、npm、Go 1.27.3+ 和[系统 WebView](https://mygo.run/docs/getting-started#install)。

在仓库根目录执行以下命令：

```sh
npm ci
npm run build:mygo-frontend
cd examples/mygo
go run .
```

在 `examples/mygo` 执行 `go build -o bin/ .`，即可生成当前平台的独立可执行文件。修改 Gallery 后，先重新构建前端，再重新构建可执行文件。

### 发布到 npm（维护者）

发布仍需登录具有 `@koma-ui` scope 发布权限的 npm 账号。公开发布前，维护者必须确认 scope 归属、打包内容和许可证；本仓库目前**没有许可证文件**。以下命令或本地打包成功均不代表已经发布。

```sh
npm ci
npx playwright install chromium
npm login
npm publish
```

组件包已配置公开访问权限。`prepublishOnly` 执行 `npm run check` 和 `npm run test:frameworks`，`prepack` 负责构建发行组件库。后续发布前由维护者选择并更新版本号，以上命令不会自动升级版本。

也可先配置具有 npm 发布权限的仓库 secret `NPM_TOKEN`（包括所需的 2FA 授权），再手动触发 GitHub Actions 的 **Publish package** 工作流。该流程在 GitHub 托管 runner 中使用 Node 22.19.0、npm 11.7.0，并执行 `npm publish --provenance`。仍须具备 token 授权和 scope 权限；GitHub 的 `id-token: write` 只提供 provenance 身份，不授予 npm 发布权限。推送代码不会自动发布。详见 [npm provenance 要求](https://docs.npmjs.com/generating-provenance-statements/)。

### Gallery 代码示例

每个组件都提供两种形式：

- **导入组件库**：精简代码，只包含该组件的入口、tokens 和一个最小示例标签。消费项目需要先安装组件包。
- **完整源代码**：未压缩的单文件 HTML，包含真实实现、必要依赖、样式、tokens 和示例初始化；保存后可离线打开。业务链接或表单提交地址按需替换。

### 构建与测试

```sh
npm run check
npm run build
npm run test:frameworks
npm run test:interaction
npm run test:a11y
npm run test:visual
```

`npm run build` 会在 `dist/` 生成组件库，在 `site/` 生成多页面 Gallery，并输出 `site/source-examples/` 下的独立源码示例。

### 使用 Vercel 部署 Gallery

在 Vercel 中导入本仓库并将项目根目录设为仓库根目录。仓库中的 `vercel.json` 已配置 `npm run build` 和 `site` 输出目录。网站 Gallery 与 npm 组件包相互独立；部署网站不会自动发布 npm 包。

### 浏览器与能力边界

组件面向支持 Custom Elements、Shadow DOM、`ElementInternals`、原生 dialog/popover 和 Web Animations 的现代浏览器；不提供有损表单或 DOM polyfill。Table 与 Tree 不做虚拟化；Upload 只在本地选择文件，不负责上传。组件注册在客户端进行，不是 SSR 渲染器。

**仓库暂未提供许可证文件。** 仓库公开不等于授予代码复用或再分发许可。
