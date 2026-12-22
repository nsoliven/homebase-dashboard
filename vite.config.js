import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = path => fileURLToPath(new URL(path, import.meta.url));
// Two pages: the dashboard, and the 3D case view it frames at /case/.
export default defineConfig({ build: { rollupOptions: { input: { main: page('index.html'), case: page('case/index.html') } }, chunkSizeWarningLimit: 900 } });
