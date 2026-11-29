import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { isKomaElement } from '@koma-ui/core/vue';

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: isKomaElement } } })],
});
