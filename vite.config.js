import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The 3D scene is loaded with React.lazy, so Three.js stays out of the first
// download. No manualChunks here: forcing vendor chunks made them preload.
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1400 },
});
