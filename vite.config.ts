import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the project at /<repo-name>/ in production builds only.
// Local dev (npm run dev) keeps the root path.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/misokathstower/' : '/',
}));
