import { defineConfig } from 'vite';

export default defineConfig({
  base: '/moonfeather-odyssey/',
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 0,
  },
});
