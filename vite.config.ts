import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'frontend',
  envDir: '..', // load .env from project root, not from frontend/
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/places': `http://127.0.0.1:${process.env.PORT || 3000}`,
      '/groups': `http://127.0.0.1:${process.env.PORT || 3000}`,
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
