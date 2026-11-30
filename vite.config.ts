import { defineConfig } from 'vite';
import { inkPlugin } from './tools/ink-vite';

export default defineConfig({
  plugins: [inkPlugin()],
  server: { port: 5173 },
  build: { target: 'es2022' },
});
