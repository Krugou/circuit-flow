import { defineConfig } from 'vite'
import pwa from './pwa-plugin.js';

// Relative base: works under /circuit-flow/ on GitHub Pages and on a custom domain.
export default defineConfig({ plugins: [pwa()], base: './' })
