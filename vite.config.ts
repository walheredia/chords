import { defineConfig } from 'vitest/config';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

/** Identificador de esta publicación (cambia en cada build). */
const BUILD_ID = Date.now().toString(36);

/**
 * Publica data.json con los repertorios y directores del repositorio.
 * La app lo consulta al abrirse (sin caché), así los dispositivos sin token
 * reciben los repertorios nuevos sin reinstalar ni borrar datos.
 */
function siteData(): Plugin {
  return {
    name: 'vxv-site-data',
    apply: 'build',
    generateBundle() {
      const dir = 'data/setlists';
      const setlists = existsSync(dir)
        ? readdirSync(dir)
            .filter((f) => f.endsWith('.json'))
            .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
        : [];
      const directors = existsSync('data/directors.json') ? JSON.parse(readFileSync('data/directors.json', 'utf8')) : [];
      this.emitFile({
        type: 'asset',
        fileName: 'data.json',
        source: JSON.stringify({ build: BUILD_ID, setlists, directors }),
      });
    },
  };
}

// La app se publica en https://walheredia.github.io/chords/
export default defineConfig({
  base: '/chords/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [
    react(),
    siteData(),
    // Versión adicional para tablets y teléfonos con navegadores viejos.
    legacy({ targets: ['chrome >= 49', 'safari >= 12', 'firefox >= 60'] }),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png'],
      manifest: {
        name: 'VxV Chords',
        short_name: 'VxV Chords',
        description: 'Cancionero en grados con transposición automática',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
