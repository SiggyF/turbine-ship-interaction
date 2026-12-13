import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/turbine-ship-interaction/' : '/',
  plugins: [tailwindcss()],
});
