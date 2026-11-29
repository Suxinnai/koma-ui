import type { Example } from './catalog.js';

type DocumentExample = Pick<Example, 'name' | 'code'>;

const layoutStyles = `
  * { box-sizing: border-box; }
  body {
    margin: 0 auto;
    padding: 32px 20px 64px;
    max-inline-size: 960px;
    background: var(--koma-paper, #fffef8);
    color: var(--koma-ink, #202820);
    font: 14px/1.6 var(--koma-font-family, system-ui, sans-serif);
  }
  .example-header { margin-block-end: 32px; }
  .example-header h1 { margin: 0 0 8px; font-size: 24px; }
  main { min-inline-size: 0; }
  main > * { max-inline-size: 100%; }
  main > :not(script) + :not(script) { margin-block-start: 16px; }
  button, input, select, textarea { font: inherit; }
`;

const htmlEntities: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => htmlEntities[character]);
}

function inlineScript(source: string): string {
  // A literal closing tag terminates HTML raw text even inside a JS string/comment.
  return `<script>\n${source.replace(/<\/script/gi, '<\\/script')}\n</script>`;
}

function inlineStyle(source: string): string {
  return `<style>\n${source.replace(/<\/style/gi, '<\\/style')}\n</style>`;
}

function wrapDocument(example: DocumentExample, dependencies: string, note: string): string {
  return `<!doctype html>
<html lang="zh-CN" data-koma-theme="light">
<head>
  <!-- ${escapeHtml(note)} -->
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(example.name)} · KOMA</title>
${dependencies}
${inlineStyle(layoutStyles)}
</head>
<body>
  <header class="example-header">
    <h1>${escapeHtml(example.name)}</h1>
  </header>
  <main>
${example.code}
  </main>
</body>
</html>
`;
}

function withModuleImports(code: string, imports: string): string {
  let hasInitializer = false;
  const initialized = code.replace(/<script\b(?=[^>]*\btype\s*=\s*["']module["'])[^>]*>/gi, opening => {
    hasInitializer = true;
    return `${opening}\n${imports}`;
  });
  return hasInitializer ? initialized : `<script type="module">\n${imports}\n</script>\n${code}`;
}

/** A minimal per-component npm import plus its first real example element. */
export function createLibrarySnippet(example: DocumentExample & { id: string }): string {
  const document = new DOMParser().parseFromString(example.code, 'text/html');
  const element = document.querySelector(`koma-${example.id}`);
  if (!element) throw new Error(`Missing component markup: ${example.id}`);
  const markup = element.outerHTML.replace(/\s+src="data:image\/[^"]*"/gi, ' src="/path/to/image.webp"');
  const note = markup === element.outerHTML ? '' : '<!-- 将 /path/to/image.webp 替换为你的图片地址。 -->\n';
  return `${note}<script type="module">\n  import '@koma-ui/core/components/${example.id}';\n  import '@koma-ui/core/tokens.css';\n</script>\n\n${markup}`;
}

/** Save this complete import-based page alongside the library's dist/ directory. */
export function createLibraryDocument(example: DocumentExample): string {
  const code = withModuleImports(example.code, "  import './dist/index.js';");
  return wrapDocument({ ...example, code }, '  <link rel="stylesheet" href="./dist/tokens.css">',
    '将此 HTML 放在 dist/ 的同级目录，通过本地 HTTP 服务打开。dist/index.js 与 dist/tokens.css 来自组件库构建；示例导航链接与表单提交地址需替换为你的真实业务地址。');
}

/** All required component definitions execute before the example markup is parsed. */
export function createSourceDocument(example: DocumentExample, implementation: string, tokens: string): string {
  return wrapDocument(example, `${inlineStyle(tokens)}\n${inlineScript(implementation)}`,
    '此文件已内嵌所需组件的真实实现、共享依赖与主题 tokens，可保存为 HTML 后直接离线打开。示例导航链接与表单提交地址需替换为真实业务地址；这些业务页面或服务不包含在文件中。');
}
