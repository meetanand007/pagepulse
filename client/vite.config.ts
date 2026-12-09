import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'query-vendor': ['@tanstack/react-query', 'zod', 'react-hook-form'],
          'recharts-vendor': ['recharts'],
          'icons-vendor': ['lucide-react', 'sonner'],
        },
      },
    },
  },
});
