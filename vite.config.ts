import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'site',
    emptyOutDir: true,
    rollupOptions: { input: { gallery: 'index.html', examples: 'examples.html' } },
  },
});
