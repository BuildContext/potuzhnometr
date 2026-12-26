import { defineConfig } from 'vite';

// Пути относительные: собранная игра работает и в корне сайта, и в подпапке, как на GitHub Pages.
export default defineConfig({ base: './' });
