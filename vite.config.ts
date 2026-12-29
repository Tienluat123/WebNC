import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    root: 'frontend',
    envDir: '..', // load .env from project root, not from frontend/
    plugins: [react()],
    // These two values are public Supabase configuration, never a database password.
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
        env.VITE_SUPABASE_URL || env.SUPABASE_URL || '',
      ),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(
        env.VITE_SUPABASE_ANON_KEY ||
          env.SUPABASE_ANON_KEY ||
          env.SUPABASE_PUBLISHABLE_KEY ||
          '',
      ),
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        '/companions': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/profile': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/posts': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/admin': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/version': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/places': `http://127.0.0.1:${process.env.PORT || 3000}`,
        '/groups': `http://127.0.0.1:${process.env.PORT || 3000}`,
      },
    },
    build: {
      outDir: '../dist',
      emptyOutDir: true,
    },
  };
});
