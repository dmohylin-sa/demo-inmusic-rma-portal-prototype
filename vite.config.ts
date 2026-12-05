import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: dist/index.html carries all JS, CSS, fonts and the logo inline, so the demo opens
// by double-click and deploys to any static path (base './').
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  build: { chunkSizeWarningLimit: 6000 },
});
