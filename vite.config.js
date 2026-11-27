import { defineConfig } from 'vite';
import { reviewApi } from './server.mjs';
export default defineConfig({ plugins: [reviewApi()], server: { host: '127.0.0.1', port: 4174, strictPort: true }, preview: { host: '127.0.0.1', port: 4174, strictPort: true } });
