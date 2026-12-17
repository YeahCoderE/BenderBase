import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' works both locally and under https://<user>.github.io/<repo>/
export default defineConfig({
  base: './',
  plugins: [react()],
});
