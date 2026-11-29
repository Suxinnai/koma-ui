# KOMA UI

KOMA UI 是一套框架无关的 TypeScript Web Components 组件库。48 个组件采用 Shadow DOM，支持浅色和深色主题，并保留浏览器原生表单与事件行为。

[在线组件库](https://koma-ui-alpha.vercel.app/) · [npm](https://www.npmjs.com/package/@koma-ui/core) · [English](./README.md)

![KOMA UI 组件库预览](./docs/images/gallery-preview.png)

## 安装

```sh
npm install @koma-ui/core
```

在 Vite 等支持 ES 模块和 CSS 导入的项目中，从客户端入口导入需要的组件和主题样式。

```ts
import '@koma-ui/core/components/button';
import '@koma-ui/core/tokens.css';
```

在页面或模板中使用组件。

```html
<koma-button variant="primary">保存</koma-button>
```

导入 `@koma-ui/core` 可一次注册全部组件。在线组件库提供可复制的包导入代码，也提供可保存后离线运行的单文件 HTML 示例。

## 框架接入

| 环境 | 接入方式 |
| --- | --- |
| React 19+ | 渲染前注册元素。使用 TypeScript 时，通过 `import type {} from '@koma-ui/core/react'` 加载 JSX 类型。用 `oninput` 等小写属性监听原生事件，从 `event.detail` 读取数据。 [React 示例](./examples/react/src/main.tsx) |
| Vue 3 + Vite | 将 `@koma-ui/core/vue` 导出的 `isKomaElement` 传给 `template.compilerOptions.isCustomElement`。挂载前注册元素，数组和对象使用 `.prop` 绑定。 [Vite 配置](./examples/vue/vite.config.ts) · [Vue 示例](./examples/vue/src/App.vue) |
| MyGo | 在 WebView 前端导入组件，并将其打包进前端产物。 [WebView 配置](https://mygo.run/docs/frontend) · [桌面端示例](./examples/mygo/main.go) |

组件依赖现代浏览器的 Web Components、`ElementInternals`、原生对话框与浮层 API，以及 Web Animations。SSR 应用应在浏览器中注册组件。

## 本地开发

需要 Node.js 22.12+ 和 npm。

```sh
git clone https://github.com/Suxinnai/koma-ui.git
cd koma-ui
npm ci
npm run dev
```

`npm run build` 将组件库构建到 `dist/`，将展示站构建到 `site/`。 [Vercel 配置](./vercel.json)

运行框架示例前，先执行 `npm run build:library`，再执行 `npm run dev --workspace @koma-ui/example-react` 或 `npm run dev --workspace @koma-ui/example-vue`。

桌面组件库示例需要 Go 1.27.3+ 和[系统 WebView](https://mygo.run/docs/getting-started#install)。在仓库根目录运行 `npm run build:mygo-frontend`，然后进入 `examples/mygo` 执行 `go run .`。

## 测试

```sh
npx playwright install chromium
npm run check
npm run test:frameworks
npm run test:interaction
npm run test:a11y
npm run test:visual
```

本地截图测试使用当前平台的基准图。GitHub Actions 使用 Windows Server 上的 Chrome 与该环境的基准图比对，并报告差异。 [Playwright 配置](./playwright.config.ts) · [CI 工作流](./.github/workflows/ci.yml)

## 发布

版本记录见[更新日志](./CHANGELOG.md)。维护者可用 `npm pack --dry-run` 检查包内容，再使用具备 `@koma-ui/core` 发布权限的 `NPM_TOKEN` 触发[手动发布工作流](./.github/workflows/publish.yml)。

## 许可证

[MIT](./LICENSE)
