# KOMA UI

KOMA UI is a framework-independent TypeScript Web Components library. Its 48 components use Shadow DOM, support light and dark themes, and work with native browser forms and events.

[Live gallery](https://koma-ui-alpha.vercel.app/) · [npm](https://www.npmjs.com/package/@koma-ui/core) · [简体中文](./README.zh-CN.md)

![KOMA UI component gallery](./docs/images/gallery-preview.png)

## Installation

```sh
npm install @koma-ui/core
```

Import the component and the theme styles in the client entry of a Vite app or another app with a bundler that handles ES modules and CSS.

```ts
import '@koma-ui/core/components/button';
import '@koma-ui/core/tokens.css';
```

Add the element to your page or template.

```html
<koma-button variant="primary">Save</koma-button>
```

Import `@koma-ui/core` to register all components at once. The gallery includes installable snippets and self-contained HTML examples you can save and run offline.

## Framework integrations

| Environment | Setup |
| --- | --- |
| React 19+ | Register the elements before rendering. In TypeScript, add `import type {} from '@koma-ui/core/react'` for JSX types. Listen for native events with lowercase props such as `oninput` and read `event.detail`. [React example](./examples/react/src/main.tsx) |
| Vue 3 + Vite | Pass `isKomaElement` from `@koma-ui/core/vue` to `template.compilerOptions.isCustomElement`. Register the elements before mounting and use `.prop` for arrays and objects. [Vite config](./examples/vue/vite.config.ts) · [Vue example](./examples/vue/src/App.vue) |
| MyGo | Import the components in your WebView frontend and include them in its production bundle. [WebView configuration](https://mygo.run/docs/frontend) · [Desktop example](./examples/mygo/main.go) |

The components require a modern browser with Web Components, `ElementInternals`, native dialog and popover APIs, and Web Animations. For SSR, register the components in the browser.

## Local development

Use Node.js 22.12+ and npm.

```sh
git clone https://github.com/Suxinnai/koma-ui.git
cd koma-ui
npm ci
npm run dev
```

`npm run build` writes the library to `dist/` and the gallery to `site/`. [Vercel configuration](./vercel.json)

To run the framework examples, build the library with `npm run build:library`, then use `npm run dev --workspace @koma-ui/example-react` or `npm run dev --workspace @koma-ui/example-vue`.

The desktop gallery requires Go 1.27.3+ and a [system WebView](https://mygo.run/docs/getting-started#install). From the repository root, run `npm run build:mygo-frontend`, then run `go run .` in `examples/mygo`.

## Tests

```sh
npx playwright install chromium
npm run check
npm run test:frameworks
npm run test:interaction
npm run test:a11y
npm run test:visual
```

Visual tests use platform-specific baselines locally. GitHub Actions compares Chrome on Windows Server against its own baselines and reports differences without rewriting them. [Playwright configuration](./playwright.config.ts) · [CI workflow](./.github/workflows/ci.yml)

## Releases

See the [changelog](./CHANGELOG.md) for release notes. Maintainers can review the package with `npm pack --dry-run` and publish a new version via the [manual publish workflow](./.github/workflows/publish.yml) using an `NPM_TOKEN` with publish access to `@koma-ui/core`.

## License

[MIT](./LICENSE)
