import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import type { Plugin, ResolvedConfig } from 'vite';
import type { Example } from '../gallery/catalog.js';
import { createSourceDocument } from '../gallery/code-documents.js';

const componentId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const sourceDirectory = 'source-examples/';

interface SourceCache {
  catalog?: Promise<Map<string, Example>>;
  tokens?: Promise<string>;
  documents: Map<string, Promise<string>>;
}

function emptyCache(): SourceCache {
  return { documents: new Map() };
}

/** One bundler graph per example preserves shared base classes and motion state. */
async function bundleExample(root: string, example: Example): Promise<string> {
  const components = new Set([example.id]);
  for (const match of example.code.matchAll(/<\s*koma-([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\b/gi)) {
    components.add(match[1].toLowerCase());
  }
  for (const id of components) {
    if (!componentId.test(id)) throw new Error(`Invalid component id: ${id}`);
    const path = resolve(root, 'src/components', `${id}.ts`);
    if (!(await stat(path)).isFile()) throw new Error(`Missing component implementation: ${id}`);
  }
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: [...components].map(id => `import './src/components/${id}.ts';`).join('\n'),
      resolveDir: root,
      sourcefile: `${example.id}-entry.ts`,
      loader: 'ts',
    },
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    minify: false,
    sourcemap: false,
    legalComments: 'inline',
    supported: { 'inline-script': true },
    write: false,
    metafile: true,
    logLevel: 'silent',
  });
  if (result.outputFiles.length !== 1 || Object.values(result.metafile.outputs).some(output => output.imports.length)) {
    throw new Error(`Component source must be one self-contained script: ${example.id}`);
  }
  return result.outputFiles[0].text;
}

async function loadCatalog(root: string): Promise<Map<string, Example>> {
  // Bundle first: the catalog uses browser-style .js specifiers for TS sources.
  // A fresh sandbox avoids Node's module cache and never calls DOM initializers.
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['gallery/catalog.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'es2022',
    write: false,
    sourcemap: false,
    logLevel: 'silent',
  });
  const module = { exports: {} as { examples?: Example[] } };
  runInNewContext(result.outputFiles[0].text, { module }, { filename: 'koma-example-catalog.cjs' });
  const examples = module.exports.examples;
  if (!Array.isArray(examples) || examples.length === 0) throw new Error('The component catalog is empty.');
  const catalog = new Map<string, Example>();
  for (const example of examples) {
    if (!componentId.test(example.id) || typeof example.name !== 'string' || typeof example.code !== 'string') {
      throw new Error('Invalid component catalog entry.');
    }
    if (catalog.has(example.id)) throw new Error(`Duplicate component example: ${example.id}`);
    catalog.set(example.id, example);
  }
  return catalog;
}

export function componentSourcePlugin(): Plugin {
  let config: ResolvedConfig;
  let cache = emptyCache();

  function catalog(state: SourceCache): Promise<Map<string, Example>> {
    if (!state.catalog) {
      state.catalog = loadCatalog(config.root).catch(error => {
        state.catalog = undefined;
        throw error;
      });
    }
    return state.catalog;
  }

  function tokens(state: SourceCache): Promise<string> {
    if (!state.tokens) {
      state.tokens = readFile(resolve(config.root, 'src/tokens.css'), 'utf8').catch(error => {
        state.tokens = undefined;
        throw error;
      });
    }
    return state.tokens;
  }

  async function documentFor(id: string): Promise<string | undefined> {
    const state = cache;
    const example = (await catalog(state)).get(id);
    if (state !== cache) return documentFor(id);
    if (!example) return undefined;
    let pending = state.documents.get(id);
    if (!pending) {
      pending = Promise.all([bundleExample(config.root, example), tokens(state)])
        .then(([implementation, css]) => createSourceDocument(example, implementation, css))
        .catch(error => {
          state.documents.delete(id);
          throw error;
        });
      state.documents.set(id, pending);
    }
    const document = await pending;
    return state === cache ? document : documentFor(id);
  }

  return {
    name: 'koma-component-source',
    configResolved(resolved) { config = resolved; },
    configureServer(server) {
      const base = new URL(config.base, 'http://koma.local/').pathname;
      const prefix = `${base}${sourceDirectory}`;
      const invalidate = (_event: string, path: string) => {
        const source = relative(config.root, path).replaceAll('\\', '/');
        if (!isAbsolute(source) && (source.startsWith('src/') || source.startsWith('gallery/'))) cache = emptyCache();
      };
      server.watcher.on('all', invalidate);
      server.httpServer?.once('close', () => server.watcher.off('all', invalidate));
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://koma.local/').pathname;
        if (!pathname.startsWith(prefix)) return next();
        response.setHeader('Cache-Control', 'no-cache');
        const match = pathname.slice(prefix.length).match(/^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\.html$/);
        if (!match) {
          response.statusCode = 404;
          response.end('Unknown component example.');
          return;
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          response.statusCode = 405;
          response.setHeader('Allow', 'GET, HEAD');
          response.end('Method not allowed.');
          return;
        }
        try {
          const document = await documentFor(match[1]);
          response.statusCode = document === undefined ? 404 : 200;
          response.setHeader('Content-Type', document === undefined ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8');
          response.end(request.method === 'HEAD' ? undefined : document ?? 'Unknown component example.');
        } catch (error) {
          server.config.logger.error(error instanceof Error ? error.stack ?? error.message : String(error));
          response.statusCode = 500;
          response.setHeader('Content-Type', 'text/plain; charset=utf-8');
          response.end('Unable to generate component source. Please retry.');
        }
      });
    },
    async buildStart() {
      cache = emptyCache();
      // Keep build --watch output current without checking generated HTML into public/.
      this.addWatchFile(resolve(config.root, 'src'));
      this.addWatchFile(resolve(config.root, 'gallery'));
    },
    async generateBundle() {
      // The catalog is the single coverage list: emit every known example, not a
      // separate hand-maintained set that can silently omit a component.
      const examples = await catalog(cache);
      for (const example of examples.values()) {
        const source = await documentFor(example.id);
        if (source === undefined) throw new Error(`Missing component example: ${example.id}`);
        this.emitFile({ type: 'asset', fileName: `${sourceDirectory}${example.id}.html`, source });
      }
    },
  };
}
