import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Local dev: the React app runs on :5173 and forwards /api to the Node server on :3000.
export default defineConfig({ plugins: [react()], base: '/', server: { proxy: { '/api': 'http://localhost:3000' } } });
