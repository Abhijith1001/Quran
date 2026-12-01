import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative asset paths, so the build works at a subpath such as
  // https://<user>.github.io/Quran/ as well as at a domain root.
  base: './',
  server: { port: 5173 },
});
