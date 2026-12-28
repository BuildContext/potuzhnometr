import { defineConfig } from 'vite';

// Пути относительные: собранная игра работает и в корне сайта, и в подпапке, как на GitHub Pages.
// Мелкие картинки в код не вшиваются: иначе на старте качалось бы и то, что понадобится только седьмому герою.
export default defineConfig({ base: './', build: { assetsInlineLimit: 0 } });
