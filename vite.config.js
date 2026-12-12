import { defineConfig } from 'vite';

// base: './' — относительные пути к ассетам (работает на Render, в подкаталогах и при открытии из dist)
export default defineConfig({
  base: './',
  server: { port: 5173, host: true, open: false },
  preview: { port: 4173, host: true },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } },
    },
  },
});
