import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// In development the landing page runs on Vite; wedding sites and APIs come from the Diday server.
const API = 'http://localhost:4321';

export default defineConfig({
  server: {
    proxy: {
      '^/(sample-[a-z]+|demo-[a-z-]+|templates|designs|login|admin|dashboard|checkin)(/.*)?$': API,
      '/static': API,
      '/uploads': API,
      '/api': API,
    },
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        home: resolve(__dirname, 'index.html'),
        sample: resolve(__dirname, 'sample/index.html'),
      },
    },
  },
});
