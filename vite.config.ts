import { defineConfig } from 'vite';
import { componentSourcePlugin } from './build/component-source.js';

export default defineConfig({
  plugins: [componentSourcePlugin()],
  build: {
    outDir: 'site',
    emptyOutDir: true,
    rollupOptions: { input: { gallery: 'index.html', examples: 'examples.html' } },
  },
});
