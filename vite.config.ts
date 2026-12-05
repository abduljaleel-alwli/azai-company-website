import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      // Define global constants if needed
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@client': path.resolve(__dirname, './client'),
        '@shared': path.resolve(__dirname, './shared'),
        '@server': path.resolve(__dirname, './server'),
      },
    },
    server: { watch: { ignored: ['**/uploads/**'] }, hmr: false },
    build: {
      target: 'esnext',
      sourcemap: false,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('vite/preload-helper') ||
              id.includes('commonjsHelpers') ||
              id.includes('/node_modules/clsx/') ||
              id.includes('/node_modules/tailwind-merge/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('/node_modules/')) {
              if (id.includes('/react-dom/') || id.includes('/react-router-dom/') || id.includes('/react-router/') || id.includes('/react/')) {
                return 'vendor-react';
              }
              if (id.includes('/motion/') || id.includes('/framer-motion/')) {
                return 'vendor-motion';
              }
              if (id.includes('/swr/')) {
                return 'vendor-swr';
              }
              if (id.includes('/recharts/') || id.includes('/d3-')) {
                return 'vendor-charts';
              }
              if (id.includes('/jspdf/') || id.includes('/html2canvas/') || id.includes('/html-to-image/')) {
                return 'vendor-pdf';
              }
              if (id.includes('/@paypal/')) {
                return 'vendor-paypal';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              if (id.includes('/tus-js-client/')) {
                return 'vendor-media';
              }
              if (id.includes('/intl-tel-input/')) {
                return 'vendor-phone';
              }
            }
          },
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
    },
  };
});
