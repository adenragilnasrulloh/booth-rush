import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built site works on any static host and any sub-path.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
